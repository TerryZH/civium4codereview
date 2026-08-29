import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const context = { module: { exports: {} } };
vm.runInNewContext(
  readFileSync(new URL('../extension/review.js', import.meta.url), 'utf8'),
  context,
);
const {
  conversationReminder,
  hasEquivalentFindingComment,
  isReviewerSessionName,
  isSupportedFile,
  modernDiffLine,
  modernDiffPath,
  pullFromPath,
  requestNextAction,
  reviewHistoryStorageKey,
  reviewerSessionName,
  reviewPullFiles,
  reviewStateEntries,
  scanPatch,
} = context.module.exports;
const plain = (value) => JSON.parse(JSON.stringify(value));

test('extension gives a concise Conversation-page handoff to inline findings', () => {
  assert.deepEqual(plain(conversationReminder(1)), {
    title: 'Review findings ready',
    message: 'I’ve drafted 1 PR review finding for you. Open Files changed to review it inline, then approve or dismiss it.',
    action: 'Open Files changed →',
  });
  assert.deepEqual(plain(conversationReminder(2)), {
    title: 'Review findings ready',
    message: 'I’ve drafted 2 PR review findings for you. Open Files changed to review them inline, then approve or dismiss each one.',
    action: 'Open Files changed →',
  });
  assert.deepEqual(plain(conversationReminder(0)), {
    title: 'Review complete',
    message: 'There are no draft PR review findings waiting for you.',
    action: null,
  });
});

test('extension recognizes GitHub conversation and Files changed routes', () => {
  assert.deepEqual(plain(pullFromPath('/TerryZH/civium4codereview/pull/2')), {
    owner: 'TerryZH', repository: 'civium4codereview', pullNumber: 2, view: 'conversation',
  });
  assert.deepEqual(plain(pullFromPath('/TerryZH/civium4codereview/pull/2/files')), {
    owner: 'TerryZH', repository: 'civium4codereview', pullNumber: 2, view: 'files',
  });
  assert.deepEqual(plain(pullFromPath('/TerryZH/civium4codereview/pull/2/changes')), {
    owner: 'TerryZH', repository: 'civium4codereview', pullNumber: 2, view: 'files',
  });
  assert.equal(pullFromPath('/TerryZH/civium4codereview/pull/2/commits'), null);
});

test('extension recognizes modern GitHub file and added-line anchors', () => {
  assert.equal(modernDiffPath('Diff for: fixture/context.ts'), 'fixture/context.ts');
  assert.equal(modernDiffPath('Changes to fixture/context.ts'), null);
  assert.equal(modernDiffLine('diff-0d2488adR2'), 2);
  assert.equal(modernDiffLine('diff-0d2488adL2'), null);
});

test('extension detects equivalent GitHub comments before publishing', () => {
  const finding = {
    path: 'fixture/context.ts',
    line: 2,
    message: 'Variable `user_id` uses snake_case.',
  };
  assert.equal(hasEquivalentFindingComment(finding, [{
    ...finding,
    body: finding.message + '\n\n_Civium reviewer session: **Solarsteady Falconridge**_',
    original_line: finding.line,
    side: 'RIGHT',
  }]), true);
  assert.equal(hasEquivalentFindingComment(finding, [{
    ...finding,
    line: 3,
    body: finding.message,
    side: 'RIGHT',
  }]), false);
});

test('extension ships with access to its default publishing service', () => {
  const manifest = JSON.parse(readFileSync(new URL('../extension/manifest.json', import.meta.url), 'utf8'));
  const worker = readFileSync(new URL('../extension/service-worker.js', import.meta.url), 'utf8');
  const origin = 'https://civium-code-review-demo.iutu-9524.chatgpt.site';

  assert.ok(worker.includes(`defaultServiceUrl = '${origin}'`));
  assert.ok(manifest.host_permissions.includes(`${origin}/*`));
  assert.ok(!worker.includes('civium-service-url'));
  assert.equal(manifest.options_ui, undefined);
  assert.equal(manifest.optional_host_permissions, undefined);
});

test('extension review finds snake_case declarations on added lines with correct new line numbers', () => {
  const patch = [
    '@@ -7,3 +7,4 @@ export function retry() {',
    ' const retryCount = 1;',
    '-const old_count = 2;',
    '+const retry_count = 3;',
    '+const account_id = getAccount();',
    ' return retryCount;',
    '@@ -20,1 +21,2 @@',
    '+let session_id = readSession();',
    '+const sessionId = session_id;',
  ].join('\n');

  assert.deepEqual(plain(scanPatch('src/retry.ts', patch)), [
    {
      path: 'src/retry.ts',
      line: 8,
      name: 'retry_count',
      message: 'Variable `retry_count` uses snake_case.',
    },
    {
      path: 'src/retry.ts',
      line: 9,
      name: 'account_id',
      message: 'Variable `account_id` uses snake_case.',
    },
    {
      path: 'src/retry.ts',
      line: 21,
      name: 'session_id',
      message: 'Variable `session_id` uses snake_case.',
    },
  ]);
});

test('extension review skips unsupported or unrendered patches', () => {
  assert.equal(isSupportedFile('src/demo.tsx'), true);
  assert.equal(isSupportedFile('README.md'), false);
  assert.deepEqual(plain(reviewPullFiles([
    { filename: 'src/demo.ts', patch: '@@ -1 +1 @@\n+const user_id = 1;' },
    { filename: 'README.md', patch: '@@ -1 +1 @@\n+const ignored_name = 1;' },
    { filename: 'src/large.ts' },
  ])), {
    findings: [{
      path: 'src/demo.ts',
      line: 1,
      name: 'user_id',
      message: 'Variable `user_id` uses snake_case.',
    }],
    filesReviewed: 1,
    filesSkipped: 2,
  });
});

test('extension companion maps the demo prompts to pull-list actions', () => {
  const pulls = [
    { pullNumber: 5, author: 'dependabot' },
    { pullNumber: 4, author: 'maya-chen' },
  ];

  assert.deepEqual(plain(requestNextAction('Review all open pull requests.', pulls)), { kind: 'review_all' });
  assert.deepEqual(plain(requestNextAction('Show pull requests pending my action.', pulls)), { kind: 'filter_needs_action' });
  assert.deepEqual(plain(requestNextAction('Show pull requests created by maya-chen.', pulls)), {
    kind: 'filter_author',
    author: 'maya-chen',
  });
  assert.deepEqual(plain(requestNextAction('Show all pull requests.', pulls)), { kind: 'show_all' });
  assert.deepEqual(plain(requestNextAction('Tell me a joke.', pulls)), { kind: 'unknown' });
});

test('extension restores only completed review states from storage', () => {
  assert.deepEqual(plain(reviewStateEntries({
    5: { status: 'complete', findingCount: 2 },
    4: { status: 'reviewing', findingCount: 0 },
    bad: { status: 'complete', findingCount: -1 },
  })), [[5, { status: 'complete', findingCount: 2 }]]);
});

test('extension uses the website reviewer session identity format', () => {
  const name = reviewerSessionName(Uint8Array.of(0, 0, 0, 0));
  assert.equal(name, 'Amberbright Badgerbay');
  assert.equal(isReviewerSessionName(name), true);
  assert.equal(isReviewerSessionName('github-user'), false);
  assert.equal(
    reviewHistoryStorageKey(name, 'civium/demo'),
    'review-states:Amberbright Badgerbay:civium/demo',
  );
  assert.notEqual(
    reviewHistoryStorageKey(name, 'civium/demo'),
    reviewHistoryStorageKey('Solarsteady Wolfridge', 'civium/demo'),
  );
});
