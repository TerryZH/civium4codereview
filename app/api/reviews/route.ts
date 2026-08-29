import { enforceRateLimit, isFixturePullNumber, startReview } from '@/db';

export async function POST(request: Request) {
  const limited = await enforceRateLimit(request, 'review', 30, 60);
  if (limited) return limited;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: 'Request body must be valid JSON.' }, { status: 400 });
  }

  const pullNumber = (body as { pull_number?: unknown } | null)?.pull_number;
  if (!isFixturePullNumber(pullNumber)) {
    return Response.json(
      { error: 'pull_number must identify one of the three demo pull requests.' },
      { status: 400 },
    );
  }

  const review = await startReview(pullNumber);
  return Response.json(review, { status: 201 });
}
