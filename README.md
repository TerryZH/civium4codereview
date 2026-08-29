# Civium Systems for Code Review — Demo

This repository implements the hackathon demo contract for Civium Systems for Code Review. Its review engine contains only a deterministic `snake_case` variable rule and is not the production Civium review engine.

## Current progress

Development Chunks 1, 4–8, and 10 are implemented with static fixture data. Safe portions of Chunk 12 judge-experience polish are also complete:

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
- a deterministic `requestNextAction` demo stand-in that maps Companion intent and page context to WebMCP calls;
- a Civium Companion that reviews every open PR or filters the list by pending action or author through WebMCP;
- clickable prompt guidance and a manual-review fallback when WebMCP is unavailable;
- a visible two-word identity that remains stable across browser restarts;
- a GitHub App publication path that labels comments by session, rejects stale findings, and reuses equivalent inline comments;
- live Approve feedback and persisted published findings with direct GitHub links;
- fixture-only API validation and removal of misleading, nonfunctional repository controls.

The pull-request detail view can also start or retry its review with synchronized persisted states.

The detail-page Approve action calls the real publication endpoint. Until GitHub bindings are configured, it fails visibly without changing the finding or simulating a comment.

## Remaining work

GitHub-dependent Chunks 2 and 3 will use [`TerryZH/civium4codereview`](https://github.com/TerryZH/civium4codereview) as both the public source repository and the dedicated fixture repository. Three frozen pull requests and minimally scoped GitHub App credentials are still required. The static fixture PR metadata must then be replaced with the real pull-request data and the complete publication flow verified. Anonymous rate limiting is required before changing the current owner-only Site to public access. Database reset and full golden-path rehearsal remain final demo-preparation tasks.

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

## Experimental Chrome extension

The unpacked Manifest V3 preview in [`extension/`](extension/) reviews the first 100 changed files on public GitHub pull requests, remembers results by reviewer session, renders draft findings on Files Changed pages, and can publish verified findings through this demo's GitHub App endpoint. It is intentionally not surfaced or claimed by the website entry page yet. See [`extension/README.md`](extension/README.md) for local installation and setup.

## Run locally

```bash
pnpm install
pnpm dev
```

The source plan is preserved in [`docs/civium-code-review-webmcp-demo-only-plan-v2.md`](docs/civium-code-review-webmcp-demo-only-plan-v2.md).

## Safety boundary

This repository must not contain production Civium/PACT code, proprietary review logic, or production GitHub credentials. The configured GitHub integration will be constrained to `TerryZH/civium4codereview`.
