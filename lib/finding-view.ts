export type StoredFinding = {
  id: string;
  path: string;
  line: number;
  message: string;
  status: 'pending' | 'publishing' | 'dismissed' | 'published';
  github_comment_url: string | null;
};

export type DetailState = {
  kind: 'loading' | 'idle' | 'reviewing' | 'ready' | 'failed';
  findings: StoredFinding[];
};

export function detailStateFrom(reviewStatus: string, findings: StoredFinding[]): DetailState {
  if (reviewStatus === 'idle') return { kind: 'idle', findings: [] };
  if (reviewStatus === 'failed') return { kind: 'failed', findings: [] };
  if (reviewStatus === 'complete') return { kind: 'ready', findings };
  return { kind: 'reviewing', findings: [] };
}

export function visibleFindingsForPath(findings: StoredFinding[], path: string) {
  return findings
    .filter((finding) => finding.path === path && finding.status !== 'dismissed')
    .sort((left, right) => left.line - right.line);
}
