import assert from 'node:assert/strict';
import { generateKeyPairSync, verify } from 'node:crypto';
import test from 'node:test';
import {
  createGithubAppJwt,
  publishGithubFinding,
  publishGithubFindingThroughHostedDemo,
} from '../lib/github-publish.ts';

const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const privateKeyPem = privateKey.export({ type: 'pkcs1', format: 'pem' }).toString();
const config = {
  appId: '12345',
  installationId: '67890',
  privateKey: privateKeyPem,
  owner: 'civium',
  repository: 'code-review-demo',
};
const finding = {
  pull_number: 102,
  head_sha: 'abc123',
  path: 'src/auth/context.ts',
  line: 36,
  side: 'RIGHT',
  message: 'Variable `user_id` uses snake_case.',
};
const source = `${'\n'.repeat(35)}const user_id = readUser();\n`;

test('GitHub App JWT contains the required claims and a valid RS256 signature', () => {
  const now = Date.UTC(2026, 7, 28, 12);
  const jwt = createGithubAppJwt(config.appId, privateKeyPem, now);
  const [header, payload, signature] = jwt.split('.');
  const claims = JSON.parse(Buffer.from(payload, 'base64url').toString());

  assert.deepEqual(JSON.parse(Buffer.from(header, 'base64url').toString()), { alg: 'RS256', typ: 'JWT' });
  assert.equal(claims.iss, config.appId);
  assert.equal(claims.iat, now / 1000 - 60);
  assert.equal(claims.exp, now / 1000 + 9 * 60);
  assert.equal(
    verify('RSA-SHA256', Buffer.from(`${header}.${payload}`), publicKey, Buffer.from(signature, 'base64url')),
    true,
  );
});

test('publishes a current finding with the reviewer session attached', async () => {
  const requests = [];
  const fetcher = async (url, init = {}) => {
    requests.push({ url, init });
    if (url.includes('/access_tokens')) return Response.json({ token: 'installation-token' });
    if (url.endsWith('/pulls/102')) return Response.json({ head: { sha: finding.head_sha } });
    if (url.startsWith('https://raw.githubusercontent.com/')) return new Response(source);
    if (url.endsWith('/pulls/102/comments?per_page=100')) return Response.json([]);
    if (url.endsWith('/pulls/102/comments')) {
      return Response.json({ id: 77, html_url: 'https://github.com/civium/code-review-demo/pull/102#discussion_r77' });
    }
    return Response.json({ message: 'Unexpected request' }, { status: 500 });
  };

  const result = await publishGithubFinding(config, finding, 'Amberbright Badgerbay', fetcher);
  assert.deepEqual(result, {
    kind: 'published',
    commentId: '77',
    commentUrl: 'https://github.com/civium/code-review-demo/pull/102#discussion_r77',
  });
  const published = JSON.parse(requests.at(-1).init.body);
  assert.deepEqual(published, {
    body: 'Variable `user_id` uses snake_case.\n\n_Civium reviewer session: **Amberbright Badgerbay**_',
    path: finding.path,
    line: finding.line,
    side: finding.side,
    commit_id: finding.head_sha,
  });
  assert.equal(requests.some(({ url }) => url.endsWith('/comments?per_page=100')), false);
});

test('always posts valid findings and refuses stale findings', async () => {
  let currentHead = finding.head_sha;
  let currentSource = source;
  let createCalls = 0;
  const fetcher = async (url, init = {}) => {
    if (url.includes('/access_tokens')) return Response.json({ token: 'installation-token' });
    if (url.endsWith('/pulls/102')) return Response.json({ head: { sha: currentHead } });
    if (url.startsWith('https://raw.githubusercontent.com/')) return new Response(currentSource);
    if (url.endsWith('/pulls/102/comments') && init.method === 'POST') {
      createCalls += 1;
      return Response.json({
        id: 77,
        html_url: 'https://github.com/civium/code-review-demo/pull/102#discussion_r77',
      });
    }
    return Response.json({ message: 'Unexpected request' }, { status: 500 });
  };

  assert.deepEqual(
    await publishGithubFinding(config, finding, 'Amberbright Badgerbay', fetcher),
    {
      kind: 'published',
      commentId: '77',
      commentUrl: 'https://github.com/civium/code-review-demo/pull/102#discussion_r77',
    },
  );
  currentSource = '';
  assert.deepEqual(
    await publishGithubFinding(config, finding, 'Amberbright Badgerbay', fetcher),
    { kind: 'invalid' },
  );
  currentSource = source;
  currentHead = 'new-head';
  assert.deepEqual(
    await publishGithubFinding(config, finding, 'Amberbright Badgerbay', fetcher),
    { kind: 'stale', currentHeadSha: 'new-head' },
  );
  assert.deepEqual(
    await publishGithubFinding(config, { ...finding, path: '../secret.ts' }, 'Amberbright Badgerbay', fetcher),
    { kind: 'invalid' },
  );
  assert.equal(createCalls, 1);
});

test('local development publishes through the configured hosted demo', async () => {
  let request;
  const result = await publishGithubFindingThroughHostedDemo(
    finding,
    'Amberbright Badgerbay',
    async (url, init) => {
      request = { url, init };
      return Response.json({
        comment_id: '88',
        comment_url: 'https://github.com/TerryZH/civium4codereview/pull/2#discussion_r88',
      });
    },
  );

  assert.deepEqual(result, {
    kind: 'published',
    commentId: '88',
    commentUrl: 'https://github.com/TerryZH/civium4codereview/pull/2#discussion_r88',
  });
  assert.equal(request.url, 'https://civium-code-review-demo.iutu-9524.chatgpt.site/api/extension/publish');
  assert.deepEqual(JSON.parse(request.init.body), {
    owner: 'TerryZH',
    repository: 'civium4codereview',
    ...finding,
    reviewer_session: 'Amberbright Badgerbay',
  });
});
