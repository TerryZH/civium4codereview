export type ReviewState = {
  status: 'loading' | 'idle' | 'reviewing' | 'complete' | 'failed';
  pendingFindingCount: number;
  approvedFindingCount: number;
};

export function reviewStateFrom(
  status: string,
  pendingFindingCount: number,
  approvedFindingCount = 0,
): ReviewState {
  if (status === 'idle') return { status, pendingFindingCount: 0, approvedFindingCount: 0 };
  if (status === 'complete') return { status, pendingFindingCount, approvedFindingCount };
  if (status === 'failed') return { status, pendingFindingCount: 0, approvedFindingCount: 0 };
  return { status: 'reviewing', pendingFindingCount: 0, approvedFindingCount: 0 };
}

export function reviewNeedsAction(state: ReviewState) {
  return state.status === 'complete' && state.pendingFindingCount > 0;
}

export function reviewSummary(state: ReviewState) {
  if (state.pendingFindingCount > 0) {
    const approved = state.approvedFindingCount > 0
      ? ` · ✓ ${state.approvedFindingCount} approved`
      : '';
    return { label: `● ${state.pendingFindingCount} pending${approved}`, tone: 'pending' } as const;
  }
  if (state.approvedFindingCount > 0) {
    return { label: `✓ ${state.approvedFindingCount} approved`, tone: 'approved' } as const;
  }
  return { label: '✓ Clean', tone: 'clean' } as const;
}

export function reviewStateOrLoading(state?: ReviewState): ReviewState {
  return state ?? { status: 'loading', pendingFindingCount: 0, approvedFindingCount: 0 };
}
