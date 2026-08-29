import { getReview } from '@/db';

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ review_id: string }> },
) {
  const review = await getReview((await params).review_id);
  return review
    ? Response.json(review)
    : Response.json({ error: 'Review not found.' }, { status: 404 });
}
