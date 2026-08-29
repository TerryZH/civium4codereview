'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { fixtureRepository, type FixturePull } from '../data';
import { detailStateFrom, visibleFindingsForPath, type DetailState, type StoredFinding } from '@/lib/finding-view';
import { githubCommentBody, hasEquivalentInlineComment, type ExistingInlineComment } from '@/lib/github-comment';
import { getReviewerSessionName, reviewerSessionHeaders } from '@/lib/reviewer-session';

function FindingMessage({ message }: { message: string }) {
  const [before, name, after] = message.split(String.fromCharCode(96));
  return name
    ? <p>{before}<code>{name}</code>{after}</p>
    : <p>{message}</p>;
}

async function loadDetailState(pullNumber: number): Promise<DetailState> {
  const response = await fetch('/api/pulls/pr_' + pullNumber + '/findings', {
    cache: 'no-store',
    headers: reviewerSessionHeaders(),
  });
  if (response.status === 404) return { kind: 'idle', findings: [] };
  if (!response.ok) throw new Error('Finding request failed');
  const result = await response.json() as {
    review_status: string;
    findings: StoredFinding[];
  };
  return detailStateFrom(result.review_status, result.findings);
}

async function hasDuplicateGithubComment(
  pullNumber: number,
  finding: StoredFinding,
  reviewerSession: string,
) {
  const { owner, repository } = fixtureRepository;
  const response = await fetch(
    `https://api.github.com/repos/${owner}/${repository}/pulls/${pullNumber}/comments?per_page=100`,
    { headers: { Accept: 'application/vnd.github+json' } },
  );
  if (!response.ok) throw new Error('Could not check GitHub for an existing comment. Try again.');
  const comments = await response.json() as ExistingInlineComment[];
  return hasEquivalentInlineComment({
    body: githubCommentBody(finding.message, reviewerSession),
    path: finding.path,
    line: finding.line,
    side: 'RIGHT',
  }, comments);
}

export default function PullDetail({ pull }: { pull: FixturePull }) {
  const [state, setState] = useState<DetailState>({ kind: 'loading', findings: [] });
  const [publishing, setPublishing] = useState<string | null>(null);
  const [publishError, setPublishError] = useState<{ id: string; message: string } | null>(null);
  const [dismissing, setDismissing] = useState<string | null>(null);
  const [dismissError, setDismissError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void loadDetailState(pull.number)
      .then((nextState) => {
        if (active) setState(nextState);
      })
      .catch(() => {
        if (active) setState({ kind: 'failed', findings: [] });
      });
    return () => { active = false; };
  }, [pull.number]);

  const findings = visibleFindingsForPath(state.findings, pull.file);
  const reviewButton = {
    loading: 'Loading review…',
    idle: 'Start review',
    reviewing: 'Reviewing…',
    ready: 'Review complete',
    failed: 'Retry review',
  }[state.kind];

  async function startReview() {
    setState({ kind: 'reviewing', findings: [] });
    try {
      const response = await fetch('/api/reviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...reviewerSessionHeaders() },
        body: JSON.stringify({ pull_number: pull.number }),
      });
      if (!response.ok) throw new Error('Review request failed');
      setState(await loadDetailState(pull.number));
    } catch {
      setState({ kind: 'failed', findings: [] });
    }
  }

  async function dismiss(findingId: string) {
    setDismissing(findingId);
    setDismissError(null);
    try {
      const response = await fetch('/api/findings/' + findingId + '/dismiss', {
        method: 'POST',
        headers: reviewerSessionHeaders(),
      });
      if (!response.ok) throw new Error('Dismiss request failed');
      const dismissed = await response.json() as StoredFinding;
      setState((current) => ({
        ...current,
        findings: current.findings.map((finding) => finding.id === dismissed.id ? dismissed : finding),
      }));
    } catch {
      setDismissError(findingId);
    } finally {
      setDismissing(null);
    }
  }

  async function approve(finding: StoredFinding) {
    setPublishError(null);
    const reviewerSession = getReviewerSessionName();
    try {
      const duplicate = await hasDuplicateGithubComment(pull.number, finding, reviewerSession);
      if (duplicate && !window.confirm(
        'A matching inline comment already exists on GitHub. Publish another comment anyway?',
      )) return;

      setPublishing(finding.id);
      setState((current) => ({
        ...current,
        findings: current.findings.map((currentFinding) =>
          currentFinding.id === finding.id ? { ...currentFinding, status: 'publishing' } : currentFinding),
      }));
      const response = await fetch('/api/findings/' + finding.id + '/publish', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...reviewerSessionHeaders() },
        body: JSON.stringify({ reviewer_session: reviewerSession }),
      });
      const result = await response.json() as { error?: string; finding?: StoredFinding };
      if (!response.ok || !result.finding) {
        throw new Error(result.error ?? 'Publish request failed.');
      }
      setState((current) => ({
        ...current,
        findings: current.findings.map((finding) =>
          finding.id === result.finding?.id ? result.finding : finding),
      }));
    } catch (error) {
      setState((current) => ({
        ...current,
        findings: current.findings.map((currentFinding) =>
          currentFinding.id === finding.id ? { ...currentFinding, status: 'pending' } : currentFinding),
      }));
      setPublishError({
        id: finding.id,
        message: error instanceof Error ? error.message : 'Publish request failed.',
      });
    } finally {
      setPublishing(null);
    }
  }

  return (
    <main className="repo-content detail-page">
      <Link className="back-link" href="/pulls" prefetch={false}>← Pull requests</Link>
      <section className="pr-title-block">
        <div>
          <h1>{pull.title} <span>#{pull.number}</span></h1>
          <p><strong>{pull.author}</strong> wants to merge 1 commit into <code>main</code> from <code>fixture/pr-{pull.number}</code></p>
        </div>
        <button
          className="review-top-button"
          type="button"
          disabled={state.kind !== 'idle' && state.kind !== 'failed'}
          onClick={() => void startReview()}
        >
          {reviewButton}
        </button>
      </section>

      <nav className="pr-tabs" aria-label="Pull request sections">
        <span>Conversation <b>0</b></span>
        <span>Commits <b>1</b></span>
        <span>Checks <b>2</b></span>
        <span className="active">Files changed <b>1</b></span>
      </nav>

      <div className="diff-summary">
        <div><strong>Showing 1 changed file</strong><span>with {pull.additions} addition{pull.additions === 1 ? '' : 's'} and {pull.deletions} deletion{pull.deletions === 1 ? '' : 's'}.</span></div>
        <div className="diff-stat" aria-label={pull.additions + ' additions and ' + pull.deletions + ' deletions'}><span /><span /><span /><i /><i /></div>
      </div>

      <section className="file-diff" aria-label={'Changes to ' + pull.file}>
        <header className="file-head">
          <div><span aria-hidden="true">▾</span><span aria-hidden="true">▤</span><strong>{pull.file}</strong></div>
          <button type="button">⋯</button>
        </header>
        <div className="hunk-row"><span>@@</span> -17,3 +18,{pull.code.length} @@</div>
        {pull.code.map((line) => {
          const lineFindings = findings.filter((finding) => finding.line === line.line);
          return <div key={line.line}>
            <div className={'diff-line ' + (line.kind === 'add' ? 'added' : '')}>
              <span className="line-number">{line.line}</span>
              <span className="line-number">{line.line}</span>
              <code><b>{line.kind === 'add' ? '+' : ' '}</b>{line.text}</code>
            </div>
            {state.kind === 'ready' && lineFindings.map((finding) => (
              <article className="finding-card" key={finding.id}>
                <header>
                  <span className="mini-mark">C</span>
                  <div>
                    <strong>{finding.status === 'published' ? 'Civium published' : 'Civium draft'}</strong>
                    <small>{finding.status === 'published' ? 'posted a review comment' : 'prepared a review comment'}</small>
                  </div>
                  <span className="draft-label">{finding.status}</span>
                </header>
                <div className="finding-body">
                  <FindingMessage message={finding.message} />
                </div>
                <div className="demo-note">
                  <div><strong>Demo note</strong><p>This is only a demo. The only issue reviewed here is whether a variable name uses snake_case.</p></div>
                  <div className="finding-actions">
                    {finding.status === 'published' ? (
                      finding.github_comment_url
                        ? <a className="published-link" href={finding.github_comment_url} target="_blank" rel="noreferrer">View comment on GitHub ↗</a>
                        : <span>Published on GitHub</span>
                    ) : (
                      <>
                        <button
                          className="approve-button"
                          type="button"
                          disabled={publishing !== null || dismissing !== null || finding.status !== 'pending'}
                          onClick={() => void approve(finding)}
                        >
                          {publishing === finding.id || finding.status === 'publishing' ? 'Publishing…' : 'Approve'}
                        </button>
                        <button
                          type="button"
                          disabled={publishing !== null || dismissing !== null || finding.status !== 'pending'}
                          onClick={() => void dismiss(finding.id)}
                        >
                          {dismissing === finding.id ? 'Dismissing…' : 'Dismiss'}
                        </button>
                      </>
                    )}
                    {publishError?.id === finding.id && <span role="alert">{publishError.message}</span>}
                    {dismissError === finding.id && <span role="alert">Could not dismiss. Try again.</span>}
                  </div>
                </div>
              </article>
            ))}
          </div>;
        })}
      </section>

      {state.kind === 'loading' && (
        <aside className="review-detail-state"><span className="detail-spinner" aria-hidden="true" /><div><strong>Loading Civium findings…</strong><p>Checking the persisted review for this pull request.</p></div></aside>
      )}
      {state.kind === 'idle' && (
        <aside className="review-detail-state"><span aria-hidden="true">○</span><div><strong>This pull request has not been reviewed</strong><p>Use Start review above to run a Civium review.</p></div></aside>
      )}
      {state.kind === 'reviewing' && (
        <aside className="review-detail-state"><span className="detail-spinner" aria-hidden="true" /><div><strong>Review in progress</strong><p>Findings will appear here when the review completes.</p></div></aside>
      )}
      {state.kind === 'failed' && (
        <aside className="review-detail-state error"><span aria-hidden="true">!</span><div><strong>Findings could not be loaded</strong><p>Use Retry review above to try again.</p></div></aside>
      )}
      {state.kind === 'ready' && findings.length === 0 && (
        <aside className="clean-preview"><span>✓</span><div><strong>No pending Civium findings</strong><p>The persisted review has no remaining draft findings.</p></div></aside>
      )}
    </main>
  );
}
