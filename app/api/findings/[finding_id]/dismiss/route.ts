import { dismissFinding, enforceRateLimit } from '@/db';
import { reviewerSessionIdFromRequest } from '@/lib/reviewer-session';

export async function POST(
  request: Request,
  { params }: { params: Promise<{ finding_id: string }> },
) {
  const limited = await enforceRateLimit(request, 'finding-action', 20, 60);
  if (limited) return limited;
  const sessionId = reviewerSessionIdFromRequest(request);
  if (!sessionId) {
    return Response.json({ error: 'A valid reviewer session is required.' }, { status: 401 });
  }

  const result = await dismissFinding((await params).finding_id, sessionId);

  if (result.kind === 'not_found') {
    return Response.json({ error: 'Finding not found.' }, { status: 404 });
  }
  if (result.kind === 'not_pending') {
    return Response.json({ error: 'Finding is not pending.', finding: result.finding }, { status: 409 });
  }
  return Response.json(result.finding);
}
