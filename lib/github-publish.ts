import { sign } from 'node:crypto';
import { githubCommentBody } from './github-comment.ts';
import { githubPatchHasFinding, type GithubPatchFile } from './github-patch-review.ts';

const githubApiVersion = '2026-03-10';
const hostedDemoPublishUrl = 'https://civium-code-review-demo.iutu-9524.chatgpt.site/api/extension/publish';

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
  const path = finding.path.split('/');
  if (path.some((part) => !part || part === '.' || part === '..')) return { kind: 'invalid' as const };
  const [pull, file] = await Promise.all([
    githubJson<{ head: { sha: string } }>(
      fetcher,
      `${baseUrl}/pulls/${finding.pull_number}`,
      installation.token,
    ),
    fetcher(
      `https://raw.githubusercontent.com/${encodeURIComponent(config.owner)}/${encodeURIComponent(config.repository)}/${finding.head_sha}/${path.map(encodeURIComponent).join('/')}`,
      { headers: { 'User-Agent': 'civium-code-review-demo' } },
    ),
  ]);
  if (pull.head.sha !== finding.head_sha) {
    return { kind: 'stale' as const, currentHeadSha: pull.head.sha };
  }
  if (!file.ok) throw new Error(`GitHub file request failed (${file.status}).`);
  const line = (await file.text()).split('\n')[finding.line - 1];
  const files: GithubPatchFile[] = [{ filename: finding.path, patch: `@@ -0,0 +${finding.line},1 @@\n+${line ?? ''}` }];
  if (!githubPatchHasFinding(files, finding)) return { kind: 'invalid' as const };

  const candidate = {
    body: githubCommentBody(finding.message, reviewerSession),
    path: finding.path,
    line: finding.line,
    side: finding.side,
  };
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

export async function publishGithubFindingThroughHostedDemo(
  finding: PublishableFinding,
  reviewerSession: string,
  fetcher: Fetcher = fetch,
) {
  const response = await fetcher(hostedDemoPublishUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      owner: 'TerryZH',
      repository: 'civium4codereview',
      ...finding,
      reviewer_session: reviewerSession,
    }),
  });
  const result = await response.json().catch(() => null) as {
    comment_id?: unknown;
    comment_url?: unknown;
    error?: unknown;
  } | null;
  if (response.status === 409) return { kind: 'stale' as const };
  if (response.status === 422) return { kind: 'invalid' as const };
  if (!response.ok || typeof result?.comment_id !== 'string' || typeof result.comment_url !== 'string') {
    throw new Error(typeof result?.error === 'string' ? result.error : 'Hosted publishing failed.');
  }
  return {
    kind: 'published' as const,
    commentId: result.comment_id,
    commentUrl: result.comment_url,
  };
}
