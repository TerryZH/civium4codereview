import assert from 'node:assert/strict';
import test from 'node:test';
import { githubCommentBody, hasEquivalentInlineComment } from '../lib/github-comment.ts';
import {
  isReviewerSessionId,
  isReviewerSessionName,
  reviewerSessionIdFromRequest,
  reviewerSessionIdHeader,
  reviewerSessionName,
} from '../lib/reviewer-session.ts';

test('reviewer sessions get stable two-word names from random bytes', () => {
  assert.equal(reviewerSessionName(Uint8Array.of(0, 0, 0, 0)), 'Amberbright Badgerbay');
  assert.match(reviewerSessionName(Uint8Array.of(7, 12, 9, 15)), /^\S+ \S+$/);
  assert.equal(isReviewerSessionName('Amberbright Badgerbay'), true);
  assert.equal(isReviewerSessionName('not-a-session'), false);
});

test('review data requires a private browser-session identifier', () => {
  const sessionId = '12345678-1234-4123-8123-123456789abc';
  assert.equal(isReviewerSessionId(sessionId), true);
  assert.equal(isReviewerSessionId('Amberbright Badgerbay'), false);
  assert.equal(reviewerSessionIdFromRequest(new Request('https://example.com')), null);
  assert.equal(reviewerSessionIdFromRequest(new Request('https://example.com', {
    headers: { [reviewerSessionIdHeader]: sessionId },
  })), sessionId);
});

test('equivalent inline comments are detected across reviewer sessions', () => {
  const candidate = {
    body: githubCommentBody('Variable `retry_count` uses snake_case.', 'Amberbright Badgerbay'),
    path: 'src/retry.ts',
    line: 37,
    side: 'RIGHT',
  };
  const existing = [{
    ...candidate,
    body: githubCommentBody('Variable `retry_count` uses snake_case.', 'Solarsteady Wolfridge'),
    original_line: 37,
  }];

  assert.equal(hasEquivalentInlineComment(candidate, existing), true);
  assert.equal(hasEquivalentInlineComment(candidate, [{ ...existing[0], line: 38 }]), false);
});
