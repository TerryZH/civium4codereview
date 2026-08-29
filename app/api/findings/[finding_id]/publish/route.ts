import {
  claimFindingForPublish,
  completeFindingPublish,
  enforceRateLimit,
  releaseFindingPublish,
} from '@/db';
import { githubConfig } from '@/lib/github-config';
import { publishGithubFinding, publishGithubFindingThroughHostedDemo } from '@/lib/github-publish';
import { isReviewerSessionName, reviewerSessionIdFromRequest } from '@/lib/reviewer-session';

export async function POST(
  request: Request,
  { params }: { params: Promise<{ finding_id: string }> },
) {
  const limited = await enforceRateLimit(request, 'publish', 10, 900);
  if (limited) return limited;
  const sessionId = reviewerSessionIdFromRequest(request);
  if (!sessionId) {
    return Response.json({ error: 'A valid reviewer session is required.' }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: 'Request body must be valid JSON.' }, { status: 400 });
  }
  const reviewerSession = (body as { reviewer_session?: unknown } | null)?.reviewer_session;
  if (!isReviewerSessionName(reviewerSession)) {
    return Response.json({ error: 'A valid reviewer session is required.' }, { status: 400 });
  }

  const findingId = (await params).finding_id;
  const claim = await claimFindingForPublish(findingId, sessionId);
  if (claim.kind === 'not_found') {
    return Response.json({ error: 'Finding not found.' }, { status: 404 });
  }
  if (claim.kind === 'not_pending') {
    return Response.json({ error: 'Finding is not pending.', finding: claim.finding }, { status: 409 });
  }

  try {
    const config = githubConfig();
    const result = config
      ? await publishGithubFinding(config, claim.finding, reviewerSession)
      : await publishGithubFindingThroughHostedDemo(claim.finding, reviewerSession);
    if (result.kind === 'stale' || result.kind === 'invalid') {
      await releaseFindingPublish(findingId, sessionId);
      return Response.json(
        { error: 'This finding is no longer present in the pull request. Review it again before publishing.' },
        { status: 409 },
      );
    }
    const finding = await completeFindingPublish(findingId, sessionId, result.commentId, result.commentUrl);
    if (!finding) throw new Error('The finding publication state changed unexpectedly.');
    return Response.json({ finding, publication: result.kind });
  } catch (error) {
    await releaseFindingPublish(findingId, sessionId);
    console.error('GitHub publication failed.', error);
    return Response.json({ error: 'GitHub could not publish this finding.' }, { status: 502 });
  }
}
