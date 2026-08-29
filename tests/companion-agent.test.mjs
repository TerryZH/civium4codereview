import assert from 'node:assert/strict';
import test from 'node:test';
import { requestNextAction } from '../lib/companion-agent.ts';

const context = {
  page: {
    path: '/pulls',
    openPullRequests: [
      { pullNumber: 103, author: 'maya-chen' },
      { pullNumber: 102, author: 'sam-rivera' },
      { pullNumber: 101, author: 'alex-kim' },
    ],
  },
  civium: {
    reviews: [
      { pullNumber: 103, status: 'complete', pendingFindingCount: 0 },
      { pullNumber: 102, status: 'complete', pendingFindingCount: 1 },
      { pullNumber: 101, status: 'idle', pendingFindingCount: 0 },
    ],
    filter: { mode: 'all' },
  },
};

test('requestNextAction turns review-all intent into one call per visible PR', () => {
  assert.deepEqual(requestNextAction('Review all open pull requests.', context), {
    kind: 'review_all',
    functionCalls: [103, 102, 101].map((pullNumber) => ({
      name: 'review_pull_request',
      params: { pull_number: pullNumber },
    })),
  });
});

test('requestNextAction turns pending-action intent into a list filter call', () => {
  assert.deepEqual(requestNextAction('Only show PRs pending my actions.', context), {
    kind: 'filter_needs_action',
    functionCalls: [{ name: 'set_pull_request_filter', params: { mode: 'needs_action' } }],
  });
});

test('requestNextAction uses page context to filter by a named author', () => {
  assert.deepEqual(requestNextAction('Show PRs created by sam-rivera.', context), {
    kind: 'filter_author',
    functionCalls: [{
      name: 'set_pull_request_filter',
      params: { mode: 'author', author: 'sam-rivera' },
    }],
  });
});

test('requestNextAction can restore the full PR list and rejects unknown intent', () => {
  assert.deepEqual(requestNextAction('Show all pull requests.', context), {
    kind: 'show_all',
    functionCalls: [{ name: 'set_pull_request_filter', params: { mode: 'all' } }],
  });
  assert.equal(requestNextAction('Show PRs by an-unknown-author.', context).kind, 'unknown');
  assert.equal(requestNextAction('Tell me a joke.', context).kind, 'unknown');
});
