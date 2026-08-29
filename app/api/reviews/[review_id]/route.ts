import { getReview, publicReview } from '@/db';
import { reviewerSessionIdFromRequest } from '@/lib/reviewer-session';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ review_id: string }> },
) {
  const sessionId = reviewerSessionIdFromRequest(request);
  if (!sessionId) {
    return Response.json({ error: 'A valid reviewer session is required.' }, { status: 401 });
  }
  const review = await getReview((await params).review_id, sessionId);
  return review
    ? Response.json(publicReview(review))
    : Response.json({ error: 'Review not found.' }, { status: 404 });
}
