import assert from 'node:assert/strict';
import test from 'node:test';
import { reviewNeedsAction, reviewStateFrom } from '../lib/review-state.ts';

test('review state maps API results to visible list states', () => {
  assert.deepEqual(reviewStateFrom('complete', 0), { status: 'complete', findingCount: 0 });
  assert.deepEqual(reviewStateFrom('complete', 2), { status: 'complete', findingCount: 2 });
  assert.deepEqual(reviewStateFrom('running', 0), { status: 'reviewing', findingCount: 0 });
  assert.deepEqual(reviewStateFrom('failed', 0), { status: 'failed', findingCount: 0 });
});

test('only completed reviews with pending findings need action', () => {
  assert.equal(reviewNeedsAction({ status: 'complete', findingCount: 2 }), true);
  assert.equal(reviewNeedsAction({ status: 'complete', findingCount: 0 }), false);
  assert.equal(reviewNeedsAction({ status: 'reviewing', findingCount: 2 }), false);
});
