export type PullRequestFilter =
  | { mode: 'all' }
  | { mode: 'needs_action' }
  | { mode: 'author'; author: string };

export type CompanionContext = {
  page: {
    path: '/pulls';
    openPullRequests: { pullNumber: number; author: string }[];
  };
  civium: {
    reviews: { pullNumber: number; status: string; pendingFindingCount: number }[];
    filter: PullRequestFilter;
  };
};

export type NextAction =
  | {
      kind: 'review_all';
      functionCalls: { name: 'review_pull_request'; params: { pull_number: number } }[];
    }
  | {
      kind: 'filter_needs_action' | 'filter_author' | 'show_all';
      functionCalls: { name: 'set_pull_request_filter'; params: PullRequestFilter }[];
    }
  | { kind: 'unknown'; functionCalls: [] };

// Demo stand-in for the production LLM that will choose functions from intent and context.
export function requestNextAction(intent: string, context: CompanionContext): NextAction {
  const words = new Set(intent.toLowerCase().match(/[a-z]+/g) ?? []);
  const mentionsPullRequests = ['pull', 'request', 'requests', 'pr', 'prs'].some((word) => words.has(word));

  if (words.has('review') && words.has('all') && mentionsPullRequests) {
    return {
      kind: 'review_all',
      functionCalls: context.page.openPullRequests.map(({ pullNumber }) => ({
        name: 'review_pull_request',
        params: { pull_number: pullNumber },
      })),
    };
  }

  const wantsAction = ['action', 'actions', 'attention'].some((word) => words.has(word));
  const wantsPending = ['pending', 'need', 'needs', 'needing', 'awaiting'].some((word) => words.has(word));
  if (mentionsPullRequests && wantsAction && wantsPending) {
    return {
      kind: 'filter_needs_action',
      functionCalls: [{ name: 'set_pull_request_filter', params: { mode: 'needs_action' } }],
    };
  }

  const author = context.page.openPullRequests.find(({ author }) =>
    intent.toLowerCase().includes(author.toLowerCase()),
  )?.author;
  if (mentionsPullRequests && author && (words.has('author') || words.has('by') || words.has('created') || words.has('opened'))) {
    return {
      kind: 'filter_author',
      functionCalls: [{ name: 'set_pull_request_filter', params: { mode: 'author', author } }],
    };
  }

  if (mentionsPullRequests && words.has('show') && words.has('all')) {
    return {
      kind: 'show_all',
      functionCalls: [{ name: 'set_pull_request_filter', params: { mode: 'all' } }],
    };
  }

  return { kind: 'unknown', functionCalls: [] };
}
