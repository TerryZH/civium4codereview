# Civium Systems for Code Review — WebMCP Demo Site Development Plan

**Status:** Narrowed hackathon scope
**Product:** Civium Systems for Code Review
**Primary deliverable:** One hosted WebMCP demo site
**Out of scope:** Browser extension

---

# 1. Hackathon Goal

Build one polished, zero-setup website that demonstrates what **Civium Systems for Code Review** would feel like if its extension were installed directly into GitHub.

The demo site should look and behave like a GitHub pull-request experience, while remaining a Civium-owned hosted application that judges can open instantly.

The core story is:

> **Civium prepares pull-request reviews with your agent. Findings appear as draft comments exactly where they belong, and nothing is published until you approve it.**

For the hackathon, Civium performs exactly one review rule:

> **Detect variables written in `snake_case`.**

---

# 2. Final Scope

The entire hackathon implementation consists of:

## A. One full-stack codebase

```text
civium-code-review-demo
```

It contains:

- GitHub-like demo UI.
- Pull-request list view.
- Pull-request detail/diff view.
- WebMCP tool registration.
- Review API.
- Review/finding persistence.
- `snake_case` detector.
- Finding retrieval.
- Draft finding rendering.
- Approve/dismiss actions.
- GitHub integration for publishing approved comments.
- Demo-session safeguards.

## B. One fixture GitHub repository

```text
TerryZH/civium4codereview
```

It contains a few permanent pull requests used as the underlying demo data.

There is **no browser extension** in the hackathon scope.

---

# 3. Product Experience

## Home Page — Disclaimer / Entry Page

The home page is **not** the pull-request list. It is a short disclaimer page that makes the purpose of the site unmistakable before the user enters the demo.

It should communicate exactly two points:

1. **This site is a demo.**
2. **It demonstrates what the GitHub Pull Requests experience is intended to look like and how it is intended to behave after a future Civium browser extension is installed on the real GitHub site.**

Suggested structure:

```text
Civium Systems for Code Review

Demo Preview

This website is a demonstration of Civium Systems for Code Review.

It shows what GitHub's Pull Requests pages are intended to look like
and how they are intended to behave after the future Civium extension
is installed on the real GitHub website.

[Enter demo]
```

The page should be concise and should not imply that the current hosted site *is* GitHub or that the browser extension already exists.

The primary CTA leads to the demo PR list.

---

## PR List

The demo PR-list page should resemble a GitHub pull-request list.

Example:

```text
Civium Systems for Code Review

Pull requests

#103  Update auth handling        Review
#102  Add retry helper            Review
#101  Update documentation        Review

Try asking your browser agent:

"Review all open pull requests."
```

Each PR can move through:

```text
Review
Reviewing…
✓ Clean
● 1 finding
● N findings
```

A human can click **Review** manually.

A browser agent can invoke the same review operation through WebMCP.

---

## PR Detail

Opening a PR should resemble GitHub's Files Changed view.

Example:

```diff
+ const user_id = getUser();
```

Immediately below the relevant line, render a finding card with **two visually distinct sections**.

### Section 1 — Finding content

This is the actual review content:

```text
Variable `user_id` uses snake_case.
```

This section should look like the substantive body of a code-review comment.

### Section 2 — Demo context

Place a divider below the real finding content.

For a **draft finding**, show:

```text
Demo note

This is only a demo. The only issue reviewed in this demo is whether
a variable name uses snake_case.

[Approve] [Dismiss]
```

The purpose is to make it impossible for a judge or public visitor to mistake the intentionally trivial review rule for the real Civium review capability.

For a **published finding**, replace the draft demo note/actions with:

```text
Demo note

This is only a demo. The only issue reviewed in this demo is whether
a variable name uses snake_case.

This comment has been published to the real GitHub pull request.

[View comment on GitHub]
```

The link should point directly to the real published GitHub PR comment.

This draft is a **Civium Finding rendered as a draft review comment**.

Before approval:

- the finding exists in Civium;
- GitHub contains no corresponding comment.

After approval:

- Civium publishes the finding as a real GitHub PR comment;
- Civium stores the resulting GitHub comment ID and URL;
- the finding remains visible in published state in the demo;
- the demo card offers a direct link to the real GitHub comment.

---

# 4. Important UI Principle

The demo site should be **GitHub-inspired**, because its purpose is to show what the future extension experience would look like inside GitHub.

However, it should not attempt to be an exact clone.

Use:

- similar information hierarchy;
- PR list rows;
- familiar tabs;
- diff-style code presentation;
- inline review-comment placement;
- GitHub-like density and workflow.

Keep visible Civium branding so users always understand they are using a Civium demo.

The home-page disclaimer is the primary explanation that this is a simulation of the future in-GitHub experience. Within the PR-list and PR-detail pages, keep a compact persistent indicator such as:

> **Civium demo — preview of the future GitHub extension experience**

This avoids confusing the hosted demo with github.com itself while still allowing the interior pages to feel close to the intended real GitHub experience.

---

# 5. Architecture

```text
                        Browser agent
                             |
                           WebMCP
                             |
                             v
                 Civium hosted demo site
                             |
             +---------------+---------------+
             |               |               |
          UI routes       API routes      Persistence
             |               |               |
             +---------------+---------------+
                             |
                       Review engine
                             |
                     snake_case detector
                             |
                             v
                       GitHub fixture repo
                             |
                   approved finding publish
                             |
                             v
                     real GitHub PR comment
```

There is only one deployable application.

---

# 6. Public / Proprietary Boundary

The hackathon codebase should contain only the **demo implementation**.

It must not contain:

- production Civium/PACT source code;
- production code-review playbooks;
- production orchestration logic;
- proprietary agent logic;
- production secrets;
- production GitHub credentials.

The README should state clearly:

> This repository implements the hackathon demo contract for Civium Systems for Code Review. Its review engine contains only a deterministic `snake_case` variable rule and is not the production Civium review engine.

---

# 7. Fixture GitHub Repository

Create:

```text
TerryZH/civium4codereview
```

Keep exactly three stable open PRs.

## PR A — Clean

Example:

```js
const userId = getUser();
```

Expected:

```text
✓ Clean
```

## PR B — One finding

Example:

```js
const user_id = getUser();
```

Expected:

```text
● 1 finding
```

## PR C — Two findings

Example:

```js
const retry_count = 3;
const account_id = getAccount();
```

Expected:

```text
● 2 findings
```

Once stable, freeze these PRs for the demo.

---

# 8. Domain Objects

## Review Project

```json
{
  "id": "review_123",
  "repository_id": "repo_demo",
  "pr_id": "pr_102",
  "pull_number": 102,
  "head_sha": "abc123",
  "status": "running"
}
```

Statuses:

```text
queued
running
complete
failed
```

The same PR at the same head SHA should not create duplicate review projects unnecessarily.

---

## Finding

```json
{
  "id": "finding_123",
  "review_id": "review_123",
  "repository_id": "repo_demo",
  "pr_id": "pr_102",
  "pull_number": 102,

  "head_sha": "abc123",

  "rule": "snake_case_variable",

  "path": "src/retry.ts",
  "line": 37,
  "side": "RIGHT",

  "message": "Variable `retry_count` uses snake_case.",

  "status": "pending",

  "github_comment_id": null
}
```

Lifecycle:

```text
                 +--> dismissed
pending ---------|
                 +--> published
```

Core invariant:

```text
pending/dismissed = Civium only

published =
Civium finding
+
real GitHub comment
```

---

# 9. Minimal API

Because the frontend and API are in the same full-stack app, keep the API small and local to the product.

## Start Review

```http
POST /api/reviews
```

Request:

```json
{
  "pull_number": 102
}
```

The server already knows the fixture repository.

Response:

```json
{
  "review_id": "review_123",
  "pr_id": "pr_102",
  "status": "queued"
}
```

---

## Review Status

```http
GET /api/reviews/{review_id}
```

Return:

- status;
- PR identity;
- head SHA;
- finding count when complete.

---

## Get Findings

Conceptually:

```text
get_findings(pr_id)
```

HTTP form:

```http
GET /api/pulls/{pr_id}/findings
```

Response:

```json
{
  "pr_id": "pr_102",
  "head_sha": "abc123",
  "review_status": "complete",
  "findings": [...]
}
```

---

## Dismiss Finding

```http
POST /api/findings/{finding_id}/dismiss
```

Behavior:

1. Validate finding is pending.
2. Mark it dismissed.
3. Do not write to GitHub.
4. Return updated finding.

---

## Publish Finding

```http
POST /api/findings/{finding_id}/publish
```

Behavior:

Before this request, the client fetches the PR's existing inline comments and compares path, line, side, and substantive body while ignoring Civium session attribution. If a potential duplicate exists, the client warns the reviewer and only sends the request when the reviewer chooses to continue.

1. Load finding.
2. Confirm it is pending.
3. Verify PR/head compatibility.
4. Build the comment body with the visible two-word reviewer session name.
5. Create a real inline GitHub PR comment. The endpoint does not suppress potential duplicates.
6. Store `github_comment_id`.
7. Mark finding `published`.
8. Return updated finding.

---

# 10. GitHub Integration

Because this is a controlled demo, GitHub integration can be extremely narrow.

The backend only needs access to:

```text
TerryZH/civium4codereview
```

Recommended permissions:

```text
Contents        Read
Metadata        Read
Pull requests   Write
```

The backend uses GitHub to:

- read fixture PR metadata;
- obtain base/head revisions or changed files;
- obtain source;
- publish an approved inline PR comment.

Judges/users do not need to authenticate with GitHub.

---

# 11. Review Rule

The entire code-review engine performs one deterministic rule:

> Find variable identifiers containing `_` on changed lines.

Support only JavaScript/TypeScript if that makes the implementation cleaner.

Recommended flow:

```text
load fixture PR
      |
      v
identify base/head
      |
      v
calculate changed lines
      |
      v
parse changed JS/TS source
      |
      v
find variable identifiers containing "_"
      |
      v
intersect with changed lines
      |
      v
create Civium Finding objects
```

Prefer an AST/parser over raw regex if inexpensive.

Do not flag:

```js
const message = "user_id";
```

or:

```js
// user_id is legacy
```

---

# 12. WebMCP Scope

Expose exactly one important WebMCP tool:

```text
review_pull_request
```

Input:

```json
{
  "pull_number": 102
}
```

Description:

> Start a Civium code review for one of the pull requests shown in this demo.

The visible **Review** button and the WebMCP tool must call the same underlying operation.

```text
                         Review button
                              |
                              v
                       startReview(pr)
                              ^
                              |
                       WebMCP execute()
```

---

## Batch Review

Do not add a special batch API.

If the user says:

> Review all open pull requests.

The browser agent should invoke:

```text
review_pull_request(101)
review_pull_request(102)
review_pull_request(103)
```

This is the primary WebMCP moment.

---

# 13. Development Chunks

## Chunk 1 — Build Disclaimer Page + GitHub-Like Static Shell

**Goal:** Make the demo purpose unmistakable, then make the in-demo experience visually show what the future GitHub extension would feel like.

Build:

- home-page disclaimer;
- **Enter demo** CTA;
- top navigation;
- repository header;
- Pull Requests tab;
- PR list;
- PR detail route;
- Files Changed-style diff layout;
- two-section Civium finding component;
- compact persistent "Civium demo" indicator on interior pages.

Use static fixture data initially.

### Acceptance criteria

On the home page, a visitor immediately understands:

1. this is a demo;
2. it previews how GitHub Pull Requests will look and behave after a future Civium extension is installed.

After entering the demo, a person should immediately understand:

> "This is showing me what Civium would look like inside GitHub."

A draft finding visibly contains:

1. the real finding content;
2. a divider;
3. the snake_case-only demo disclaimer;
4. Approve / Dismiss actions.

### Human tasks

1. Decide final Civium visual branding.
2. Approve the exact home-page disclaimer language.
3. Decide how closely the interior demo should resemble GitHub.
4. Add a compact persistent "Civium demo" marker to interior pages.
5. Review the UI specifically for possible confusion with real GitHub.
6. Approve the draft finding's two-section design.
7. Approve the published finding's "View comment on GitHub" treatment.
8. Freeze the primary demo viewport/layout.

---

## Chunk 2 — Create Fixture GitHub Repo

### Human tasks

1. Use the existing public `TerryZH/civium4codereview` repository.
2. Add a small JS/TS project.
3. Create PR A — clean.
4. Create PR B — one snake_case variable.
5. Create PR C — two snake_case variables.
6. Record expected files/lines/findings.
7. Freeze the PR contents once stable.

---

## Chunk 3 — Create Civium Demo GitHub App

### Work

Implement server-side GitHub authentication.

### Human tasks

1. Create the Civium GitHub App.
2. Configure:
   - Contents: Read
   - Metadata: Read
   - Pull requests: Write
3. Generate private key.
4. Store credentials in deployment secrets.
5. Install App only on the fixture repo.
6. Verify repository reading.
7. Verify inline comment publishing.

---

## Chunk 4 — Implement Review + Finding Persistence

Build the core data model:

```text
start review
    |
    v
ReviewProject
    |
    v
Finding[]
```

Persist both.

### Acceptance criteria

A completed review and its findings survive browser refresh/navigation.

---

## Chunk 5 — Implement Snake-Case Detection

Build the deterministic scanner.

### Acceptance tests

Must find:

```js
const user_id = 123;
let retry_count = 3;
```

Must not find:

```js
const userId = 123;
const retryCount = 3;
const text = "user_id";
```

### Human tasks

1. Manually verify fixture PR expected findings.
2. Compare scanner output with expected counts.
3. Lock test fixtures.

---

## Chunk 6 — Wire PR List to Real Review State

Replace static statuses with backend state.

Flow:

```text
Review
   |
   v
Reviewing…
   |
   +--> ✓ Clean
   |
   +--> ● N findings
```

### Acceptance criteria

All three fixture PRs independently reach their expected result.

Refresh restores state.

---

## Chunk 7 — Wire PR Detail to `get_findings(pr_id)`

On PR detail:

```text
load PR
   |
   v
get_findings(pr_id)
   |
   v
match path + line
   |
   v
render Civium draft inline
```

### Acceptance criteria

The one-finding PR renders exactly one draft at the expected diff line.

The two-finding PR renders exactly two.

---

## Chunk 8 — Implement Dismiss

Flow:

```text
Civium draft
    |
  Dismiss
    |
    v
finding.status = dismissed
    |
    v
draft disappears
```

GitHub must remain untouched.

---

## Chunk 9 — Implement Approve / Publish

Flow:

```text
Civium draft
    |
  Approve
    |
    v
publish finding
    |
    v
GitHub inline PR comment
    |
    v
finding.status = published
    |
    v
Civium draft disappears
```

### Acceptance criteria

Before approval:

- no GitHub comment;
- finding card contains the real finding content;
- below a divider, the demo note explicitly says the demo only checks whether variable names use snake_case;
- Approve and Dismiss are available.

After approval:

- real GitHub comment exists at the correct line;
- the comment visibly names the two-word reviewer session that published it;
- an equivalent existing inline comment triggers a warning before publishing, and the reviewer decides whether to create another comment;
- finding stores GitHub comment ID and URL;
- the finding is rendered in published state rather than as a pending draft;
- below the divider, the demo note still explains the narrow snake_case-only review scope;
- a **View comment on GitHub** link opens the real published comment.

---

## Chunk 10 — Add WebMCP

Only after manual Review works end-to-end.

Register:

```text
review_pull_request
```

Test:

> Review all open pull requests.

Expected visible transition:

```text
#101  Reviewing…
#102  Reviewing…
#103  Reviewing…

then

#101  ✓ Clean
#102  ● 1 finding
#103  ● 2 findings
```

---

## Chunk 11 — Add Minimal Staleness Protection

Every review/finding is tied to:

```text
head_sha
```

Before publishing:

```text
finding.head_sha == current fixture PR head SHA
```

If not, refuse publication and require re-review.

No rebasing logic.

---

## Chunk 12 — Polish the Judge Experience

The judge experience must be:

```text
open URL
   |
   v
read 2-point disclaimer
   |
   v
Enter demo
   |
   v
no signup
   |
   v
no extension
   |
   v
no GitHub login
   |
   v
"Review all open pull requests."
```

Improve:

- loading transitions;
- review status visibility;
- clear finding counts;
- inline draft visual quality;
- approve/dismiss feedback;
- link to real GitHub comment after publication;
- explanatory copy kept minimal.

---

# 14. Golden Demo Path

The project is done when this works reliably:

1. Open the Civium demo website.
2. Read the home-page disclaimer:
   - this is a demo;
   - it previews how GitHub Pull Requests will look and behave after a future Civium extension is installed.
3. Click **Enter demo**.
4. See three GitHub-like open PRs.
5. All show **Review**.
6. Tell the browser agent:
   > Review all open pull requests.
7. Agent invokes WebMCP once per PR.
8. Rows show **Reviewing…**
9. Results become:
   - PR A → `✓ Clean`
   - PR B → `● 1 finding`
   - PR C → `● 2 findings`
10. Open PR B.
11. See a GitHub-like Files Changed view.
12. See `const user_id = ...`.
13. See a **Civium draft** attached directly below that line.
14. The finding card's first section contains the real finding:
    > Variable `user_id` uses snake_case.
15. Below a divider, the second section states:
    > This is only a demo. The only issue reviewed in this demo is whether a variable name uses snake_case.
16. Confirm no GitHub comment exists yet.
17. Click **Approve**.
18. Civium publishes a real inline comment to the fixture GitHub PR.
19. The Civium card switches to **published** state.
20. The real finding content remains visible.
21. Below the divider, the demo note still explains the snake_case-only scope.
22. The published state shows:
    > This comment has been published to the real GitHub pull request.
23. Click **View comment on GitHub**.
24. Verify the real GitHub comment exists.
25. Refresh the demo page.
26. Published state remains and the finding does not return as a pending draft.

That is the entire hackathon product.

---

# 15. Explicit Out-of-Scope List

The following are now explicitly out of scope:

- Chrome Web Store distribution.
- Real-user repository onboarding.
- User GitHub OAuth.
- Multi-repository support.
- Arbitrary repository selection.
- Production Civium review engine.
- Multiple review rules.
- AI fixes.
- Repair workflows.
- Review chat.
- Automatic PR approval.
- CI/Checks integration.
- IDE integration.
- Webhooks.
- Background review.
- Agent orchestration beyond WebMCP invoking the review tool.

An unpacked Chrome extension companion was completed as an optional stretch artifact. It is not required for the hosted WebMCP judge path.

---

# 16. Human Tasks Checklist

## Product / UX

- [ ] Confirm final product name: **Civium Systems for Code Review**.
- [ ] Decide final demo URL.
- [ ] Approve the home-page disclaimer language.
- [ ] Confirm the disclaimer explicitly says:
  - [ ] this is a demo;
  - [ ] it demonstrates how GitHub Pull Requests will look and behave after a future Civium extension is installed.
- [ ] Approve GitHub-inspired visual direction.
- [ ] Ensure the demo is clearly branded as Civium, not presented as github.com.
- [ ] Review the PR list layout.
- [ ] Review the PR detail/diff layout.
- [ ] Review the two-section finding design.
- [ ] Confirm draft findings show the snake_case-only demo note after a divider.
- [ ] Confirm published findings show a direct **View comment on GitHub** link.
- [ ] Approve final "killer story" copy.

## GitHub Fixture Setup

- [x] Select the public `TerryZH/civium4codereview` repository.
- [x] Add small JS/TS fixtures.
- [x] Create clean PR A.
- [x] Create one-finding PR B.
- [x] Create two-finding PR C.
- [x] Verify exact expected finding locations.
- [x] Freeze fixture PRs.

## GitHub App

- [x] Create Civium GitHub App.
- [x] Grant minimal permissions.
- [x] Generate private key.
- [x] Store secrets securely.
- [x] Install only on fixture repo.
- [x] Verify read access.
- [x] Verify comment publishing.
- [x] Verify no unnecessary GitHub permissions are granted.

## Hosted Demo

- [x] Provision deployment.
- [x] Provision persistent storage.
- [x] Configure GitHub secrets.
- [x] Constrain all demo actions to the fixture repository.
- [x] Add anonymous/demo rate limiting.
- [x] Ensure users cannot use the demo API against arbitrary GitHub repos.
- [x] Test from a clean demo state.
- [x] Test in ChatGPT's challenge-supported WebMCP browser environment.

## Challenge / Compliance

- [ ] Register for challenge.
- [x] Create public hackathon repository: `TerryZH/civium4codereview`.
- [x] Confirm no production Civium/PACT code is committed.
- [x] Confirm no secrets are committed.
- [ ] Ask organizers whether using a real GitHub fixture repo/comment publication is acceptable.
- [ ] Ask whether GitHub-inspired styling and links to real GitHub comments are acceptable in the submission/demo.
- [ ] Confirm final authoritative submission deadline.
- [ ] Submit well before that deadline.

## Demo Preparation

- [x] Reset Civium review/finding database.
- [ ] Remove previous published demo comments from fixture PRs.
- [ ] Confirm fixture PR head SHAs.
- [x] Run full golden path.
- [ ] Repeat from fresh session.
- [ ] Record demo only after repeatability is confirmed.

---

# 17. Definition of Done

The demo is finished when a judge can understand the product from one uninterrupted flow:

```text
GitHub-like PR list
        |
        | "Review all open pull requests."
        v
      WebMCP
        |
        v
      Civium
        |
        +--> ✓ Clean
        |
        +--> ● Finding
                 |
                 v
        GitHub-like PR detail
                 |
                 v
        Civium draft at exact line
                 |
             human approves
                 |
                 v
          real GitHub comment
```

The final product promise:

> **Civium Systems for Code Review prepares your pull-request reviews before you open them. Findings appear as draft comments exactly where they belong, and nothing is published until you approve it.**

That is the final narrowed hackathon scope.
