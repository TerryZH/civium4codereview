import { getFindings } from '@/db';
import { getPullById } from '@/app/pulls/data';

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ pr_id: string }> },
) {
  const prId = (await params).pr_id;
  if (!getPullById(prId)) {
    return Response.json({ error: 'Pull request not found.' }, { status: 404 });
  }

  const result = await getFindings(prId);
  if (!result) return Response.json({ error: 'Review not found.' }, { status: 404 });

  return Response.json({
    pr_id: result.review.pr_id,
    head_sha: result.review.head_sha,
    review_status: result.review.status,
    findings: result.findings,
  });
}
