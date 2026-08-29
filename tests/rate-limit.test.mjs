import assert from 'node:assert/strict';
import test from 'node:test';
import {
  hashRateLimitClient,
  rateLimitClient,
  rateLimitWindow,
} from '../lib/rate-limit.ts';

test('groups one client into fixed rate-limit windows without storing its address', async () => {
  const headers = new Headers({ 'CF-Connecting-IP': '203.0.113.7' });
  const client = rateLimitClient(headers);

  assert.equal(client, '203.0.113.7');
  assert.deepEqual(rateLimitWindow(90_999, 60), { bucket: 1, resetAt: 120 });
  assert.match(await hashRateLimitClient(client), /^[a-f0-9]{64}$/);
  assert.notEqual(await hashRateLimitClient(client), client);
});
