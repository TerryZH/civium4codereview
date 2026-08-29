import { env } from 'cloudflare:workers';
import { fixturePulls, getPull } from '@/app/pulls/data';
import { findFixtureViolations } from '@/lib/fixture-review';
import {
  hashRateLimitClient,
  rateLimitClient,
  rateLimitResponse,
  rateLimitWindow,
} from '@/lib/rate-limit';

export type ReviewProject = {
  id: string;
  session_id: string | null;
  repository_id: string;
  pr_id: string;
  pull_number: number;
  head_sha: string;
  status: 'queued' | 'running' | 'complete' | 'failed';
  finding_count: number;
  created_at: string;
  updated_at: string;
};

export type Finding = {
  id: string;
  review_id: string;
  repository_id: string;
  pr_id: string;
  pull_number: number;
  head_sha: string;
  rule: 'snake_case_variable';
  path: string;
  line: number;
  side: 'RIGHT';
  message: string;
  status: 'pending' | 'publishing' | 'dismissed' | 'published';
  github_comment_id: string | null;
  github_comment_url: string | null;
  created_at: string;
  updated_at: string;
};

const repositoryId = 'repo_demo';
let ready: Promise<void> | undefined;

export function publicReview({ session_id: sessionId, ...review }: ReviewProject) {
  void sessionId;
  return review;
}

function database() {
  if (!env.DB) throw new Error('Cloudflare D1 binding `DB` is unavailable.');
  return env.DB;
}

export function ensureDatabase() {
  const db = database();
  ready ??= db.batch([
    db.prepare(`CREATE TABLE IF NOT EXISTS review_projects (
      id TEXT PRIMARY KEY NOT NULL,
      session_id TEXT,
      repository_id TEXT NOT NULL,
      pr_id TEXT NOT NULL,
      pull_number INTEGER NOT NULL,
      head_sha TEXT NOT NULL,
      status TEXT NOT NULL,
      finding_count INTEGER DEFAULT 0 NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )`),
    db.prepare(`CREATE UNIQUE INDEX IF NOT EXISTS idx_reviews_session_repository_pull_head
      ON review_projects (session_id, repository_id, pull_number, head_sha)`),
    db.prepare(`CREATE INDEX IF NOT EXISTS idx_reviews_session_pr_created
      ON review_projects (session_id, pr_id, created_at)`),
    db.prepare(`CREATE TABLE IF NOT EXISTS findings (
      id TEXT PRIMARY KEY NOT NULL,
      review_id TEXT NOT NULL REFERENCES review_projects(id) ON DELETE CASCADE,
      repository_id TEXT NOT NULL,
      pr_id TEXT NOT NULL,
      pull_number INTEGER NOT NULL,
      head_sha TEXT NOT NULL,
      rule TEXT NOT NULL,
      path TEXT NOT NULL,
      line INTEGER NOT NULL,
      side TEXT NOT NULL,
      message TEXT NOT NULL,
      status TEXT NOT NULL,
      github_comment_id TEXT,
      github_comment_url TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )`),
    db.prepare('CREATE INDEX IF NOT EXISTS idx_findings_review ON findings (review_id)'),
    db.prepare('CREATE INDEX IF NOT EXISTS idx_findings_pr ON findings (pr_id)'),
    db.prepare(`CREATE TABLE IF NOT EXISTS rate_limits (
      key TEXT PRIMARY KEY NOT NULL,
      count INTEGER NOT NULL,
      expires_at INTEGER NOT NULL
    )`),
    db.prepare('PRAGMA optimize'),
  ]).then(() => undefined);
  return ready;
}

export async function enforceRateLimit(
  request: Request,
  scope: string,
  limit: number,
  windowSeconds: number,
  headers: Record<string, string> = {},
) {
  await ensureDatabase();
  const now = Date.now();
  const { bucket, resetAt } = rateLimitWindow(now, windowSeconds);
  const client = await hashRateLimitClient(rateLimitClient(request.headers));
  const db = database();
  await db.prepare('DELETE FROM rate_limits WHERE expires_at < ?')
    .bind(Math.floor(now / 1000))
    .run();
  const row = await db.prepare(`INSERT INTO rate_limits (key, count, expires_at)
    VALUES (?, 1, ?)
    ON CONFLICT(key) DO UPDATE SET count = count + 1
    RETURNING count`)
    .bind(`${scope}:${bucket}:${client}`, resetAt)
    .first<{ count: number }>();
  return row && row.count > limit ? rateLimitResponse(limit, resetAt, headers) : null;
}

export async function getReview(reviewId: string, sessionId: string) {
  await ensureDatabase();
  return database()
    .prepare('SELECT * FROM review_projects WHERE id = ? AND session_id = ?')
    .bind(reviewId, sessionId)
    .first<ReviewProject>();
}

export async function startReview(pullNumber: number, sessionId: string) {
  const pull = getPull(pullNumber);
  if (!pull) return null;
  await ensureDatabase();

  const db = database();
  const prId = `pr_${pull.number}`;
  const existing = await db
    .prepare(`SELECT * FROM review_projects
      WHERE session_id = ? AND repository_id = ? AND pull_number = ? AND head_sha = ? LIMIT 1`)
    .bind(sessionId, repositoryId, pull.number, pull.headSha)
    .first<ReviewProject>();
  if (existing) return existing;

  const reviewId = `review_${crypto.randomUUID()}`;
  const now = new Date().toISOString();
  const inserted = await db
    .prepare(`INSERT OR IGNORE INTO review_projects
      (id, session_id, repository_id, pr_id, pull_number, head_sha, status, finding_count, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, 'queued', 0, ?, ?)`)
    .bind(reviewId, sessionId, repositoryId, prId, pull.number, pull.headSha, now, now)
    .run();

  if (!inserted.meta.changes) {
    return db
      .prepare(`SELECT * FROM review_projects
        WHERE session_id = ? AND repository_id = ? AND pull_number = ? AND head_sha = ? LIMIT 1`)
      .bind(sessionId, repositoryId, pull.number, pull.headSha)
      .first<ReviewProject>();
  }

  try {
    await db
      .prepare("UPDATE review_projects SET status = 'running', updated_at = ? WHERE id = ?")
      .bind(new Date().toISOString(), reviewId)
      .run();

    const findings = findFixtureViolations(pull);
    const completedAt = new Date().toISOString();
    const statements = findings.map((finding) =>
      db.prepare(`INSERT INTO findings
        (id, review_id, repository_id, pr_id, pull_number, head_sha, rule, path, line, side, message, status, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, 'snake_case_variable', ?, ?, 'RIGHT', ?, 'pending', ?, ?)`)
        .bind(
          `finding_${crypto.randomUUID()}`,
          reviewId,
          repositoryId,
          prId,
          pull.number,
          pull.headSha,
          finding.path,
          finding.line,
          `Variable \`${finding.name}\` uses snake_case.`,
          completedAt,
          completedAt,
        ),
    );
    statements.push(
      db.prepare("UPDATE review_projects SET status = 'complete', finding_count = ?, updated_at = ? WHERE id = ?")
        .bind(findings.length, completedAt, reviewId),
    );
    await db.batch(statements);
  } catch (error) {
    await db
      .prepare("UPDATE review_projects SET status = 'failed', updated_at = ? WHERE id = ?")
      .bind(new Date().toISOString(), reviewId)
      .run();
    throw error;
  }

  return getReview(reviewId, sessionId);
}

export async function getFindings(prId: string, sessionId: string) {
  await ensureDatabase();
  const db = database();
  const review = await db
    .prepare(`SELECT * FROM review_projects
      WHERE pr_id = ? AND session_id = ? ORDER BY created_at DESC LIMIT 1`)
    .bind(prId, sessionId)
    .first<ReviewProject>();
  if (!review) return null;

  const { results } = await db
    .prepare('SELECT * FROM findings WHERE review_id = ? ORDER BY path, line')
    .bind(review.id)
    .all<Finding>();
  return { review, findings: results };
}

export async function dismissFinding(findingId: string, sessionId: string) {
  await ensureDatabase();
  const db = database();
  const updated = await db
    .prepare(`UPDATE findings SET status = 'dismissed', updated_at = ?
      WHERE id = ? AND status = 'pending'
      AND review_id IN (SELECT id FROM review_projects WHERE session_id = ?)`)
    .bind(new Date().toISOString(), findingId, sessionId)
    .run();
  const finding = await db
    .prepare(`SELECT findings.* FROM findings
      JOIN review_projects ON review_projects.id = findings.review_id
      WHERE findings.id = ? AND review_projects.session_id = ?`)
    .bind(findingId, sessionId)
    .first<Finding>();

  if (!finding) return { kind: 'not_found' as const };
  if (!updated.meta.changes) return { kind: 'not_pending' as const, finding };
  return { kind: 'dismissed' as const, finding };
}

export async function claimFindingForPublish(findingId: string, sessionId: string) {
  await ensureDatabase();
  const db = database();
  const updated = await db
    .prepare(`UPDATE findings SET status = 'publishing', updated_at = ?
      WHERE id = ? AND status = 'pending'
      AND review_id IN (SELECT id FROM review_projects WHERE session_id = ?)`)
    .bind(new Date().toISOString(), findingId, sessionId)
    .run();
  const finding = await db
    .prepare(`SELECT findings.* FROM findings
      JOIN review_projects ON review_projects.id = findings.review_id
      WHERE findings.id = ? AND review_projects.session_id = ?`)
    .bind(findingId, sessionId)
    .first<Finding>();

  if (!finding) return { kind: 'not_found' as const };
  if (!updated.meta.changes) return { kind: 'not_pending' as const, finding };
  return { kind: 'claimed' as const, finding };
}

export async function releaseFindingPublish(findingId: string, sessionId: string) {
  await ensureDatabase();
  await database()
    .prepare(`UPDATE findings SET status = 'pending', updated_at = ?
      WHERE id = ? AND status = 'publishing'
      AND review_id IN (SELECT id FROM review_projects WHERE session_id = ?)`)
    .bind(new Date().toISOString(), findingId, sessionId)
    .run();
}

export async function completeFindingPublish(
  findingId: string,
  sessionId: string,
  githubCommentId: string,
  githubCommentUrl: string,
) {
  await ensureDatabase();
  const db = database();
  const updated = await db
    .prepare(`UPDATE findings
      SET status = 'published', github_comment_id = ?, github_comment_url = ?, updated_at = ?
      WHERE id = ? AND status = 'publishing'
      AND review_id IN (SELECT id FROM review_projects WHERE session_id = ?)`)
    .bind(githubCommentId, githubCommentUrl, new Date().toISOString(), findingId, sessionId)
    .run();
  if (!updated.meta.changes) return null;
  return db
    .prepare(`SELECT findings.* FROM findings
      JOIN review_projects ON review_projects.id = findings.review_id
      WHERE findings.id = ? AND review_projects.session_id = ?`)
    .bind(findingId, sessionId)
    .first<Finding>();
}

export function isFixturePullNumber(value: unknown): value is number {
  return Number.isInteger(value) && fixturePulls.some((pull) => pull.number === value);
}
