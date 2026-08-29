import assert from 'node:assert/strict';
import test from 'node:test';
import {
  reviewNeedsAction,
  reviewStateFrom,
  reviewStateOrLoading,
  reviewSummary,
} from '../lib/review-state.ts';

test('review state maps API results to visible list states', () => {
  assert.deepEqual(reviewStateFrom('idle', 0), {
    status: 'idle', pendingFindingCount: 0, approvedFindingCount: 0,
  });
  assert.deepEqual(reviewStateFrom('complete', 0, 1), {
    status: 'complete', pendingFindingCount: 0, approvedFindingCount: 1,
  });
  assert.deepEqual(reviewStateFrom('complete', 2), {
    status: 'complete', pendingFindingCount: 2, approvedFindingCount: 0,
  });
  assert.deepEqual(reviewStateFrom('running', 0), {
    status: 'reviewing', pendingFindingCount: 0, approvedFindingCount: 0,
  });
  assert.deepEqual(reviewStateFrom('failed', 0), {
    status: 'failed', pendingFindingCount: 0, approvedFindingCount: 0,
  });
});

test('only completed reviews with pending findings need action', () => {
  assert.equal(reviewNeedsAction({ status: 'complete', pendingFindingCount: 2, approvedFindingCount: 0 }), true);
  assert.equal(reviewNeedsAction({ status: 'complete', pendingFindingCount: 0, approvedFindingCount: 1 }), false);
  assert.equal(reviewNeedsAction({ status: 'reviewing', pendingFindingCount: 2, approvedFindingCount: 0 }), false);
});

test('summarizes clean, approved, pending, and mixed findings distinctly', () => {
  assert.deepEqual(reviewSummary(reviewStateFrom('complete', 0, 0)), { label: '✓ Clean', tone: 'clean' });
  assert.deepEqual(reviewSummary(reviewStateFrom('complete', 0, 1)), { label: '✓ 1 approved', tone: 'approved' });
  assert.deepEqual(reviewSummary(reviewStateFrom('complete', 2, 0)), { label: '● 2 pending', tone: 'pending' });
  assert.deepEqual(reviewSummary(reviewStateFrom('complete', 1, 2)), { label: '● 1 pending · ✓ 2 approved', tone: 'pending' });
});

test('missing review state falls back to loading during fixture changes', () => {
  assert.deepEqual(reviewStateOrLoading(undefined), {
    status: 'loading', pendingFindingCount: 0, approvedFindingCount: 0,
  });
});
