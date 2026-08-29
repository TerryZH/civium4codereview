export type ReviewState = {
  status: 'loading' | 'idle' | 'reviewing' | 'complete' | 'failed';
  findingCount: number;
};

export function reviewStateFrom(status: string, findingCount: number): ReviewState {
  if (status === 'complete') return { status, findingCount };
  if (status === 'failed') return { status, findingCount: 0 };
  return { status: 'reviewing', findingCount: 0 };
}

export function reviewNeedsAction(state: ReviewState) {
  return state.status === 'complete' && state.findingCount > 0;
}

export function reviewStateOrLoading(state?: ReviewState): ReviewState {
  return state ?? { status: 'loading', findingCount: 0 };
}
