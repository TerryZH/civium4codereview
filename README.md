# Civium Systems for Code Review — Demo

This repository implements the hackathon demo contract for Civium Systems for Code Review. Its review engine contains only a deterministic `snake_case` variable rule and is not the production Civium review engine.

## Current progress

The core demo is implemented against three frozen pull requests in [`TerryZH/civium4codereview`](https://github.com/TerryZH/civium4codereview):

- disclaimer and entry page;
- GitHub-inspired pull request list;
- pull request Files Changed views;
- inline two-section Civium draft findings;
- persistent Civium demo labeling;
- D1-backed review projects and findings;
- start-review, review-status, and finding-retrieval API routes;
- review deduplication for the same fixture PR and head SHA;
- TypeScript-AST detection of snake_case variable declarations on changed lines;
- live Review buttons with persisted Clean/Finding states on the PR list;
- persisted findings matched to exact file and line positions in PR detail diffs;
- pending-only finding dismissal persisted in D1 with immediate draft removal;
- a registered `review_pull_request` WebMCP tool constrained to the three fixture pull requests;
- a deterministic `requestNextAction` demo stand-in that maps Companion intent and page context to tool-shaped actions;
- a Civium Companion that reviews every open PR or filters the list by pending action or author in any supported browser, alongside registered WebMCP tools for browser agents;
- clickable prompt guidance and a manual-review fallback when WebMCP is unavailable;
- a visible two-word identity that remains stable across browser restarts;
- a GitHub App publication path that labels comments by session, rejects stale findings, and lets reviewers confirm potential duplicate comments before publishing;
- D1-backed per-client rate limiting on every anonymous mutation route;
- live Approve feedback and persisted published findings with direct GitHub links;
- fixture-only API validation and removal of misleading, nonfunctional repository controls.

The pull-request detail view can also start or retry its review with synchronized persisted states.

The detail-page Approve action checks for a potential duplicate, leaves the decision to the reviewer, and then publishes through the configured GitHub App. The publish endpoint always creates the requested comment.

## Remaining work

The product is feature-complete. Remaining work is submission-only: record and upload the demo video, fill the entrant details, submit on Devpost, and freeze the submitted repository and deployment during judging.

## GitHub publication configuration

Install a GitHub App with **Pull requests: Write** only on `TerryZH/civium4codereview`, then provide these server-side bindings:

```text
GITHUB_APP_ID
GITHUB_INSTALLATION_ID
GITHUB_PRIVATE_KEY
GITHUB_REPOSITORY_OWNER
GITHUB_REPOSITORY_NAME
```

Keep the private key in deployment secrets or an ignored local environment file. Do not commit it.

## Optional Chrome extension

The Manifest V3 companion preview in [`extension/`](extension/) reviews the first 100 changed files on public GitHub pull requests, remembers results by reviewer session, renders draft findings on Files Changed pages, and can publish verified findings through this demo's GitHub App endpoint. It demonstrates how the same draft-first workflow can live on GitHub, but it is optional: the hosted WebMCP site remains the canonical judge path. See [`extension/README.md`](extension/README.md) for local installation.

## Run locally

```bash
pnpm install
pnpm dev
```

Validate the project with:

```bash
pnpm test
pnpm lint
pnpm build
```

The deployed golden path and submission instructions are in [`docs/devpost-submission-draft.md`](docs/devpost-submission-draft.md). The recording script and shot list are in [`docs/submission-media-plan.md`](docs/submission-media-plan.md).

The source plan is preserved in [`docs/civium-code-review-webmcp-demo-only-plan-v2.md`](docs/civium-code-review-webmcp-demo-only-plan-v2.md).

## Safety boundary

This repository must not contain production Civium/PACT code, proprietary review logic, or production GitHub credentials. The configured GitHub integration will be constrained to `TerryZH/civium4codereview`.
