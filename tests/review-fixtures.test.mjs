import assert from 'node:assert/strict';
import test from 'node:test';
import { fixturePulls, getPullById } from '../app/pulls/data.ts';
import { findFixtureViolations } from '../lib/fixture-review.ts';
import { scanSnakeCaseVariables } from '../lib/snake-case.ts';

test('fixture review produces the locked 0, 1, and 2 finding counts', () => {
  assert.deepEqual(fixturePulls.map((pull) => findFixtureViolations(pull).length), [0, 1, 2]);
  assert.deepEqual(
    fixturePulls.flatMap(findFixtureViolations).map((finding) => finding.name),
    ['user_id', 'retry_count', 'account_id'],
  );
});

test('fixture pull IDs accept only the three demo pull requests', () => {
  assert.equal(getPullById('pr_102')?.number, 102);
  assert.equal(getPullById('pr_999'), undefined);
  assert.equal(getPullById('../pr_102'), undefined);
});

test('scanner finds snake_case declarations only on changed lines', () => {
  const source = [
    'const user_id = 123;',
    'let retry_count = 3;',
    'const userId = 123;',
    'const retryCount = 3;',
    'const text = "account_id";',
    '// const ignored_name = 1;',
  ].join('\n');

  assert.deepEqual(scanSnakeCaseVariables(source, new Set([1, 2, 3, 4, 5, 6])), [
    { name: 'user_id', line: 1 },
    { name: 'retry_count', line: 2 },
  ]);
  assert.deepEqual(scanSnakeCaseVariables(source, new Set([2])), [
    { name: 'retry_count', line: 2 },
  ]);
  assert.deepEqual(
    scanSnakeCaseVariables('const session_id = readSession();', new Set([1]), 'source.js'),
    [{ name: 'session_id', line: 1 }],
  );
});
