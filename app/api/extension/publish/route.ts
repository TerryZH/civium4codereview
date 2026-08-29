import { enforceRateLimit } from '@/db';
import { githubConfig } from '@/lib/github-config';
import { publishGithubFinding } from '@/lib/github-publish';
import { isReviewerSessionName } from '@/lib/reviewer-session';

const corsHeaders = {
  'Access-Control-Allow-Headers': 'Content-Type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Origin': '*',
};

function json(body: object, status = 200) {
  return Response.json(body, { status, headers: corsHeaders });
}

export function OPTIONS() {
  return new Response(null, { status: 204, headers: corsHeaders });
}

export async function POST(request: Request) {
  const limited = await enforceRateLimit(request, 'publish', 10, 900, corsHeaders);
  if (limited) return limited;

  let body: Record<string, unknown>;
  try {
    body = await request.json() as Record<string, unknown>;
  } catch {
    return json({ error: 'Request body must be valid JSON.' }, 400);
  }

  const config = githubConfig();
  if (!config) return json({ error: 'GitHub publishing is not configured yet.' }, 503);
  if (
    typeof body.owner !== 'string'
    || typeof body.repository !== 'string'
    || body.owner.toLowerCase() !== config.owner.toLowerCase()
    || body.repository.toLowerCase() !== config.repository.toLowerCase()
  ) {
    return json({ error: 'This repository is not configured for Civium publishing.' }, 403);
  }
  if (!isReviewerSessionName(body.reviewer_session)) {
    return json({ error: 'A valid reviewer session is required.' }, 400);
  }
  if (
    !Number.isInteger(body.pull_number)
    || Number(body.pull_number) < 1
    || typeof body.head_sha !== 'string'
    || !/^[a-f0-9]{7,64}$/i.test(body.head_sha)
    || typeof body.path !== 'string'
    || body.path.length < 1
    || body.path.length > 1024
    || !Number.isInteger(body.line)
    || Number(body.line) < 1
    || typeof body.message !== 'string'
    || body.message.length < 1
    || body.message.length > 1000
  ) {
    return json({ error: 'The finding is invalid.' }, 400);
  }

  try {
    const result = await publishGithubFinding(config, {
      pull_number: Number(body.pull_number),
      head_sha: body.head_sha,
      path: body.path,
      line: Number(body.line),
      side: 'RIGHT',
      message: body.message,
    }, body.reviewer_session);
    if (result.kind === 'stale') {
      return json({ error: 'This pull request changed after review. Review it again before publishing.' }, 409);
    }
    if (result.kind === 'invalid') {
      return json({ error: 'This finding is no longer present in the pull request.' }, 422);
    }
    return json({
      publication: result.kind,
      comment_id: result.commentId,
      comment_url: result.commentUrl,
    });
  } catch (error) {
    console.error('Extension publication failed.', error);
    return json({ error: 'GitHub could not publish this finding.' }, 502);
  }
}
