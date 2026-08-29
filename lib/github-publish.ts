import { sign } from 'node:crypto';
import {
  findEquivalentInlineComment,
  githubCommentBody,
  type ExistingInlineComment,
} from './github-comment.ts';
import { githubPatchHasFinding, type GithubPatchFile } from './github-patch-review.ts';

const githubApiVersion = '2026-03-10';

type Fetcher = (input: string, init?: RequestInit) => Promise<Response>;

export type GithubPublishConfig = {
  appId: string;
  installationId: string;
  privateKey: string;
  owner: string;
  repository: string;
};

export type PublishableFinding = {
  pull_number: number;
  head_sha: string;
  path: string;
  line: number;
  side: 'RIGHT';
  message: string;
};

type GithubReviewComment = ExistingInlineComment & {
  id: number;
  html_url: string;
};

function encode(value: object) {
  return Buffer.from(JSON.stringify(value)).toString('base64url');
}

export function createGithubAppJwt(
  appId: string,
  privateKey: string,
  now = Date.now(),
) {
  const issuedAt = Math.floor(now / 1000);
  const unsigned = `${encode({ alg: 'RS256', typ: 'JWT' })}.${encode({
    iat: issuedAt - 60,
    exp: issuedAt + 9 * 60,
    iss: appId,
  })}`;
  const normalizedKey = privateKey.replace(/\\n/g, '\n');
  return `${unsigned}.${sign('RSA-SHA256', Buffer.from(unsigned), normalizedKey).toString('base64url')}`;
}

async function githubJson<T>(
  fetcher: Fetcher,
  url: string,
  token: string,
  init?: RequestInit,
) {
  const response = await fetcher(url, {
    ...init,
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      'User-Agent': 'civium-code-review-demo',
      'X-GitHub-Api-Version': githubApiVersion,
      ...init?.headers,
    },
  });
  if (!response.ok) {
    const error = await response.json().catch(() => null) as { message?: string } | null;
    throw new Error(`GitHub request failed (${response.status})${error?.message ? `: ${error.message}` : ''}`);
  }
  return response.json() as Promise<T>;
}

export async function publishGithubFinding(
  config: GithubPublishConfig,
  finding: PublishableFinding,
  reviewerSession: string,
  fetcher: Fetcher = fetch,
) {
  const appJwt = createGithubAppJwt(config.appId, config.privateKey);
  const installation = await githubJson<{ token: string }>(
    fetcher,
    `https://api.github.com/app/installations/${encodeURIComponent(config.installationId)}/access_tokens`,
    appJwt,
    {
      method: 'POST',
      body: JSON.stringify({
        repositories: [config.repository],
        permissions: { pull_requests: 'write' },
      }),
    },
  );
  const baseUrl = `https://api.github.com/repos/${encodeURIComponent(config.owner)}/${encodeURIComponent(config.repository)}`;
  const [pull, files] = await Promise.all([
    githubJson<{ head: { sha: string } }>(
      fetcher,
      `${baseUrl}/pulls/${finding.pull_number}`,
      installation.token,
    ),
    githubJson<GithubPatchFile[]>(
      fetcher,
      `${baseUrl}/pulls/${finding.pull_number}/files?per_page=100`,
      installation.token,
    ),
  ]);
  if (pull.head.sha !== finding.head_sha) {
    return { kind: 'stale' as const, currentHeadSha: pull.head.sha };
  }
  if (!githubPatchHasFinding(files, finding)) return { kind: 'invalid' as const };

  const candidate = {
    body: githubCommentBody(finding.message, reviewerSession),
    path: finding.path,
    line: finding.line,
    side: finding.side,
  };
  const comments = await githubJson<GithubReviewComment[]>(
    fetcher,
    `${baseUrl}/pulls/${finding.pull_number}/comments?per_page=100`,
    installation.token,
  );
  const equivalent = findEquivalentInlineComment(candidate, comments);
  if (equivalent) {
    return {
      kind: 'reused' as const,
      commentId: String(equivalent.id),
      commentUrl: equivalent.html_url,
    };
  }

  const comment = await githubJson<{ id: number; html_url: string }>(
    fetcher,
    `${baseUrl}/pulls/${finding.pull_number}/comments`,
    installation.token,
    {
      method: 'POST',
      body: JSON.stringify({
        ...candidate,
        commit_id: finding.head_sha,
      }),
    },
  );
  return {
    kind: 'published' as const,
    commentId: String(comment.id),
    commentUrl: comment.html_url,
  };
}
