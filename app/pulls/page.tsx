'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { requestNextAction, type PullRequestFilter } from '@/lib/companion-agent';
import { reviewerSessionHeaders } from '@/lib/reviewer-session';
import {
  reviewNeedsAction,
  reviewStateFrom,
  reviewStateOrLoading,
  reviewSummary,
  type ReviewState,
} from '@/lib/review-state';
import { fixturePulls } from './data';

const initialStates = Object.fromEntries(
  fixturePulls.map((pull) => [pull.number, {
    status: 'loading',
    pendingFindingCount: 0,
    approvedFindingCount: 0,
  }]),
) as Record<number, ReviewState>;
const exampleAuthor = fixturePulls[1].author;

type WebMcpTool = { name: string };
type WebMcpInput = { pull_number?: number; mode?: PullRequestFilter['mode']; author?: string };
type WebModelContext = {
  registerTool: (tool: {
    name: string;
    description: string;
    inputSchema: Record<string, unknown>;
    execute: (input: WebMcpInput) => Promise<string>;
  }, options: { signal: AbortSignal }) => Promise<void>;
  getTools: () => Promise<WebMcpTool[]>;
  executeTool: (tool: WebMcpTool, input: string) => Promise<string | null>;
};

function modelContext() {
  return (document as Document & { modelContext?: WebModelContext }).modelContext;
}

async function loadReviewState(pullNumber: number): Promise<ReviewState> {
  try {
    const response = await fetch('/api/pulls/pr_' + pullNumber + '/findings', {
      cache: 'no-store',
      headers: reviewerSessionHeaders(),
    });
    if (response.status === 404) {
      return { status: 'idle', pendingFindingCount: 0, approvedFindingCount: 0 };
    }
    if (!response.ok) {
      return { status: 'failed', pendingFindingCount: 0, approvedFindingCount: 0 };
    }

    const review = await response.json() as {
      review_status: string;
      findings: { status: string }[];
    };
    return reviewStateFrom(
      review.review_status,
      review.findings.filter((finding) => finding.status === 'pending').length,
      review.findings.filter((finding) => finding.status === 'published').length,
    );
  } catch {
    return { status: 'failed', pendingFindingCount: 0, approvedFindingCount: 0 };
  }
}

function ReviewControl({
  pullNumber,
  state,
  onReview,
}: {
  pullNumber: number;
  state: ReviewState;
  onReview: (pullNumber: number) => void;
}) {
  if (state.status === 'loading') return <span className="review-loading">Loading…</span>;
  if (state.status === 'reviewing') {
    return <span className="reviewing-label"><i aria-hidden="true" /> Reviewing…</span>;
  }
  if (state.status === 'complete') {
    const summary = reviewSummary(state);
    return (
      <Link className={'review-result ' + summary.tone} href={'/pulls/' + pullNumber} prefetch={false}>
        {summary.label}
      </Link>
    );
  }

  return (
    <>
      <span>{state.status === 'failed' ? 'Review failed' : 'Not reviewed'}</span>
      <button type="button" onClick={() => onReview(pullNumber)}>
        {state.status === 'failed' ? 'Retry' : 'Review'}
      </button>
    </>
  );
}

export default function PullRequests() {
  const [states, setStates] = useState(initialStates);
  const [prompt, setPrompt] = useState('');
  const [companionReply, setCompanionReply] = useState('Ask me to review every open pull request, show the ones needing action, or filter by author.');
  const [companionWorking, setCompanionWorking] = useState(false);
  const [pullFilter, setPullFilter] = useState<PullRequestFilter>({ mode: 'all' });

  useEffect(() => {
    let active = true;
    void Promise.all(
      fixturePulls.map(async (pull) => [pull.number, await loadReviewState(pull.number)] as const),
    ).then((entries) => {
      if (active) setStates(Object.fromEntries(entries));
    });
    return () => { active = false; };
  }, []);

  const review = useCallback(async (pullNumber: number) => {
    setStates((current) => ({
      ...current,
      [pullNumber]: { status: 'reviewing', pendingFindingCount: 0, approvedFindingCount: 0 },
    }));

    try {
      const response = await fetch('/api/reviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...reviewerSessionHeaders() },
        body: JSON.stringify({ pull_number: pullNumber }),
      });
      if (!response.ok) throw new Error('Review request failed');
      const result = await response.json() as { status: string; finding_count: number };
      setStates((current) => ({
        ...current,
        [pullNumber]: reviewStateFrom(result.status, result.finding_count, 0),
      }));
      return true;
    } catch {
      setStates((current) => ({
        ...current,
        [pullNumber]: { status: 'failed', pendingFindingCount: 0, approvedFindingCount: 0 },
      }));
      return false;
    }
  }, []);

  useEffect(() => {
    const mcp = modelContext();
    if (!mcp) return;
    const controller = new AbortController();
    void Promise.all([
      mcp.registerTool({
        name: 'review_pull_request',
        description: 'Start a Civium code review for one pull request shown in this demo.',
        inputSchema: {
          type: 'object',
          properties: { pull_number: { type: 'integer', enum: fixturePulls.map((pull) => pull.number) } },
          required: ['pull_number'],
          additionalProperties: false,
        },
        execute: async ({ pull_number }) => {
          if (typeof pull_number !== 'number' || !fixturePulls.some((pull) => pull.number === pull_number)) {
            throw new Error('Unknown fixture pull request.');
          }
          return JSON.stringify({ pull_number, success: await review(pull_number) });
        },
      }, { signal: controller.signal }),
      mcp.registerTool({
        name: 'set_pull_request_filter',
        description: 'Show all pull requests, only completed reviews with pending findings, or pull requests by one author.',
        inputSchema: {
          type: 'object',
          properties: {
            mode: { type: 'string', enum: ['all', 'needs_action', 'author'] },
            author: { type: 'string', enum: fixturePulls.map((pull) => pull.author) },
          },
          required: ['mode'],
          additionalProperties: false,
        },
        execute: async ({ mode, author }) => {
          if (mode === 'all' || mode === 'needs_action') {
            setPullFilter({ mode });
          } else if (mode === 'author' && typeof author === 'string' && fixturePulls.some((pull) => pull.author === author)) {
            setPullFilter({ mode, author });
          } else {
            throw new Error('Invalid pull request filter.');
          }
          return JSON.stringify({ mode, author, success: true });
        },
      },
      { signal: controller.signal }),
    ]).catch(() => undefined);
    return () => controller.abort();
  }, [review]);

  async function askCompanion(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextAction = requestNextAction(prompt, {
      page: {
        path: '/pulls',
        openPullRequests: fixturePulls.map((pull) => ({ pullNumber: pull.number, author: pull.author })),
      },
      civium: {
        reviews: fixturePulls.map((pull) => {
          const state = reviewStateOrLoading(states[pull.number]);
          return {
            pullNumber: pull.number,
            status: state.status,
            pendingFindingCount: state.pendingFindingCount,
          };
        }),
        filter: pullFilter,
      },
    });
    if (nextAction.kind === 'unknown') {
      setCompanionReply('For this demo, AI is not connected. Try one of the examples below.');
      return;
    }

    setPrompt('');
    setCompanionWorking(true);
    setCompanionReply(nextAction.kind === 'review_all'
      ? 'Reviewing all open pull requests…'
      : 'Updating the pull request list…');
    try {
      const mcp = modelContext();
      if (!mcp) throw new Error('WebMCP unavailable');
      const tools = await mcp.getTools();
      const results = await Promise.all(nextAction.functionCalls.map(async (functionCall) => {
        const tool = tools.find(({ name }) => name === functionCall.name);
        if (!tool) throw new Error('WebMCP tool unavailable');
        const result = await mcp.executeTool(tool, JSON.stringify(functionCall.params));
        return result ? (JSON.parse(result) as { success: boolean }).success : false;
      }));
      if (!results.every(Boolean)) throw new Error('WebMCP action failed');
      setCompanionReply(nextAction.kind === 'filter_author'
        ? `Showing pull requests created by ${'author' in nextAction.functionCalls[0].params ? nextAction.functionCalls[0].params.author : ''}.`
        : {
            review_all: 'Done — review results are ready below.',
            filter_needs_action: 'Showing completed reviews that need your action.',
            show_all: 'Showing all open pull requests.',
          }[nextAction.kind]);
    } catch {
      setCompanionReply(nextAction.kind === 'review_all'
        ? 'WebMCP is not available in this browser. Click Review next to each pull request instead.'
        : 'This Companion filter requires WebMCP in the supported browser.');
    } finally {
      setCompanionWorking(false);
    }
  }

  const queueBusy = Object.values(states).some((state) => state.status === 'loading' || state.status === 'reviewing');
  const visiblePulls = pullFilter.mode === 'needs_action'
    ? fixturePulls.filter((pull) => reviewNeedsAction(reviewStateOrLoading(states[pull.number])))
    : pullFilter.mode === 'author'
      ? fixturePulls.filter((pull) => pull.author === pullFilter.author)
      : fixturePulls;

  return (
    <main className="repo-content pull-list-page">
      <div className="page-title-row">
        <div>
          <p className="section-kicker">Pull requests</p>
          <h1>Review queue</h1>
          <p>Three stable fixture pull requests are ready for a Civium review.</p>
        </div>
      </div>

      <section className="companion" aria-label="Civium Companion">
        <header>
          <span className="companion-avatar" aria-hidden="true">C</span>
          <div><strong>Civium Companion</strong><p>Demo review assistant</p></div>
          <span className="companion-presence"><i aria-hidden="true" />{companionWorking ? 'Working' : 'Ready'}</span>
        </header>
        <p className="companion-reply" aria-live="polite">{companionReply}</p>
        <form onSubmit={(event) => void askCompanion(event)}>
          <input
            id="companion-prompt"
            aria-label="Message Civium Companion"
            placeholder="Review all open pull requests."
            value={prompt}
            onChange={(event) => setPrompt(event.target.value)}
          />
          <button type="submit" disabled={companionWorking || queueBusy || !prompt.trim()}>Send <span aria-hidden="true">→</span></button>
        </form>
        <div className="companion-suggestions">
          <span>Try an example</span>
          <div>
            <a href="#companion-prompt" onClick={(event) => { event.preventDefault(); setPrompt('Review all open pull requests.'); }}>Review all open pull requests</a>
            <a href="#companion-prompt" onClick={(event) => { event.preventDefault(); setPrompt('Show pull requests pending my action.'); }}>Show pull requests pending my action</a>
            <a href="#companion-prompt" onClick={(event) => { event.preventDefault(); setPrompt(`Show pull requests created by ${exampleAuthor}.`); }}>Show pull requests created by {exampleAuthor}</a>
            <a href="#companion-prompt" onClick={(event) => { event.preventDefault(); setPrompt('Show all pull requests.'); }}>Show all pull requests</a>
          </div>
        </div>
      </section>

      <section className="pull-box" aria-label="Open pull requests">
        <header className="pull-box-head">
          <strong><span aria-hidden="true">⑂</span> 3 Open</strong>
          <span>0 Closed</span>
          <div className="pull-list-filters">
            {pullFilter.mode === 'needs_action' && <strong className="active-list-filter">Needs your action</strong>}
            {pullFilter.mode === 'author' && <strong className="active-list-filter">Author: {pullFilter.author}</strong>}
            <span>Author⌄</span><span>Sort⌄</span>
          </div>
        </header>
        {visiblePulls.map((pull) => (
          <article className="pull-row" key={pull.number}>
            <span className="pull-icon" aria-hidden="true">⑂</span>
            <div className="pull-main">
              <Link href={'/pulls/' + pull.number} prefetch={false}>{pull.title}</Link>
              <p>#{pull.number} opened by {pull.author} · {pull.summary}</p>
              <div className="labels"><span>demo fixture</span><span>{pull.file.endsWith('.ts') ? 'typescript' : 'javascript'}</span></div>
            </div>
            <div className="review-state" aria-live="polite">
              <ReviewControl pullNumber={pull.number} state={reviewStateOrLoading(states[pull.number])} onReview={review} />
            </div>
          </article>
        ))}
        {visiblePulls.length === 0 && (
          <p className="pull-empty" role="status">
            {Object.values(states).some((state) => state.status === 'loading')
              ? 'Checking reviews…'
              : pullFilter.mode === 'author'
                ? `No open pull requests were created by ${pullFilter.author}.`
                : 'No reviewed pull requests need your action.'}
          </p>
        )}
      </section>
      <p className="list-footnote">Tip: click a result to inspect its findings in the diff.</p>
    </main>
  );
}
