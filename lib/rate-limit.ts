export function rateLimitClient(headers: Headers) {
  return headers.get('CF-Connecting-IP')?.trim() || 'unknown';
}

export function rateLimitWindow(now: number, windowSeconds: number) {
  const bucket = Math.floor(now / 1000 / windowSeconds);
  return { bucket, resetAt: (bucket + 1) * windowSeconds };
}

export async function hashRateLimitClient(client: string) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(client));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

export function rateLimitResponse(
  limit: number,
  resetAt: number,
  headers: Record<string, string> = {},
) {
  const now = Math.floor(Date.now() / 1000);
  return Response.json(
    { error: 'Too many requests. Try again later.' },
    {
      status: 429,
      headers: {
        ...headers,
        'Retry-After': String(Math.max(1, resetAt - now)),
        'X-RateLimit-Limit': String(limit),
        'X-RateLimit-Remaining': '0',
        'X-RateLimit-Reset': String(resetAt),
      },
    },
  );
}
