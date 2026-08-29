import { getFindings } from '@/db';
import { getPullById } from '@/app/pulls/data';
import { reviewerSessionIdFromRequest } from '@/lib/reviewer-session';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ pr_id: string }> },
) {
  const sessionId = reviewerSessionIdFromRequest(request);
  if (!sessionId) {
    return Response.json({ error: 'A valid reviewer session is required.' }, { status: 401 });
  }
  const prId = (await params).pr_id;
  const pull = getPullById(prId);
  if (!pull) {
    return Response.json({ error: 'Pull request not found.' }, { status: 404 });
  }

  const result = await getFindings(prId, sessionId);
  if (!result) {
    return Response.json({
      pr_id: prId,
      head_sha: pull.headSha,
      review_status: 'idle',
      findings: [],
    });
  }

  return Response.json({
    pr_id: result.review.pr_id,
    head_sha: result.review.head_sha,
    review_status: result.review.status,
    findings: result.findings,
  });
}
