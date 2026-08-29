# Devpost Submission Draft — Civium Systems for Code Review

Status: final-copy draft updated August 29, 2026. Perform one last accuracy pass after the demo video is uploaded.

Official challenge links:

- [Challenge overview](https://webmcp.devpost.com/)
- [Official rules](https://webmcp.devpost.com/rules)
- [Resources and FAQ](https://webmcp.devpost.com/resources)

## Submission requirements

The submission deadline is **September 3, 2026 at 4:00 PM EDT** (1:00 PM PT).

- [ ] Join the challenge and create the Devpost submission.
- [x] Provide a working live URL that judges can open in ChatGPT's in-app browser or Chrome 149+ with WebMCP enabled.
- [x] Provide an English project description covering the WebMCP fit, user experience, human-agent collaboration, and implementation.
- [x] Provide a public GitHub, GitLab, or Bitbucket repository.
- [x] Add an open-source license that is visible at the top of the public repository page.
- [x] Ensure the repository contains all source, assets, setup instructions, and testing instructions needed to evaluate the project.
- [ ] Provide a public YouTube demo with audio, shorter than three minutes.
- [ ] Keep the submitted Devpost page, repository, and live deployment unchanged after the deadline and throughout judging.

This project was created during the submission period. The current Git history begins on August 27, 2026, after the August 25 start date, so no pre-existing-work explanation should be necessary.

## Core form copy

### Project name

Civium Systems for Code Review

### Tagline

AI prepares the review. Humans make the call.

### Short description

Thorough code review demands sustained attention across every changed line. Civium gives reviewers an AI-assisted first pass: the agent works through the pull-request queue, places findings beside the relevant code, and brings possible issues forward for judgment. Every finding starts as a draft. The reviewer decides what to dismiss and what is worth publishing.

### Full project story

#### Inspiration

Code review is one of the highest-leverage parts of software development, and one of the most attention-intensive. Every change asks a reviewer to understand the surrounding context, trace its consequences, spot risks, and decide what actually matters.

AI can reduce the mechanical load of that first pass. But replacing the reviewer with a bot creates a different problem: noisy comments, shallow conclusions, and no clear human ownership.

Civium is built around a simple split. Let the agent prepare the review. Let the reviewer apply judgment.

#### What it does

Civium turns the pull-request queue into a shared workspace for a reviewer and an agent.

The agent can:

- review one pull request or the entire open queue;
- bring forward the pull requests that still need a decision; and
- organize the queue by author.

The reviewer sees each result in the normal review flow. Clean pull requests are marked clearly. Findings appear directly below the relevant changed lines, where the reviewer can understand the code around them. Every finding is a private draft until the reviewer dismisses or approves it.

The demo uses one intentionally narrow, deterministic rule: it finds snake_case variable declarations on changed JavaScript and TypeScript lines. That keeps the result repeatable and the promise honest. The point of this project is not to pretend we built a complete review engine in ten days. It is to show a better way for people and agents to review code together.

In the final submission build, approving a pending finding will publish a real inline comment to a dedicated example GitHub repository. Before posting, the client will warn when an equivalent comment may already exist and let the reviewer decide whether to continue. Publication will preserve reviewer-session attribution and refuse to publish a finding if the pull request has changed since it was reviewed.

An optional unpacked Chrome extension companion demonstrates the same draft-first review flow directly on GitHub's Files changed page. Judges do not need to install it: the hosted WebMCP application contains the complete canonical experience.

> Final accuracy gate: the preceding publication paragraph must remain only if the deployed build completes and verifies the real GitHub flow. Otherwise replace it with an explicit limitation.

#### Why WebMCP is the right fit

Code review is not one click. The agent needs to know which pull requests are open, which have already been reviewed, and which still need a human decision. Making it hunt through page markup and guess which controls to click would be slow and fragile.

WebMCP lets Civium expose those actions directly. The page tells the agent what it can do and which pull requests are valid. The agent can work through the queue reliably, while Civium owns validation, saved state, and everything the reviewer sees on screen. If WebMCP is unavailable, the same workflow still works by hand.

#### What people and agents can do together

The reviewer can say, "Review all open pull requests," instead of opening each pull request and starting each review one by one. The agent handles the repetitive first pass and then narrows the queue to the results that need judgment.

The person stays in the loop the whole time. They can watch each review finish, open the relevant diff, judge the finding in context, and decide what happens next. Nothing is published simply because the agent found it.

The agent provides coverage. The reviewer provides context, judgment, and accountability.

#### How it creates a better user experience

- One request starts the first pass across the whole queue.
- Reviewers get a prepared first pass that highlights changes worth closer attention.
- Findings appear beside the code, not in a separate report.
- Clean results are visible without creating extra review noise.
- Findings remain drafts until a person decides what to do.
- Every agent action is reflected in the interface and has a manual fallback.

#### How WebMCP is implemented

The pull-request queue registers two tools through `document.modelContext.registerTool`:

1. `review_pull_request` accepts one validated pull-request number and starts its review.
2. `set_pull_request_filter` accepts a constrained mode for showing all pull requests, reviews needing action, or pull requests from a known author.

Both tools update the same React state used by the visible interface. Review requests call server routes backed by Cloudflare D1. Review projects are deduplicated by repository, pull-request number, and head SHA. A TypeScript AST scanner evaluates only added lines, and persisted findings are matched back to their file and line in the diff.

The on-page Civium Companion is a deterministic demo stand-in for intent selection: it maps a small set of supported requests to the same underlying actions exposed by the registered WebMCP tools. The on-page box works without WebMCP, while browser agents can use the semantic tools directly. This keeps the interaction repeatable and makes unsupported requests explicit instead of pretending that a general AI model is connected.

#### How we built it

- React 19 and Next.js-compatible routing via Vinext
- TypeScript
- WebMCP declarative tool registration through `document.modelContext`
- Cloudflare Workers and D1 for persisted reviews and findings
- Babel's TypeScript-aware parser for deterministic AST inspection
- Node's built-in test runner for fixture, state, scanner, session, and comment-equivalence tests

#### Challenges

The hardest design question was not how to make the agent do more. It was deciding where the agent should stop. Civium needs to save reviewers time without silently speaking on their behalf.

That led to a strict boundary: the agent may organize and prepare the review, but publication belongs to the person. We also kept the demo honest. The rule is intentionally small, API inputs are constrained, and GitHub publication is limited to verified findings on three frozen fixture pull requests.

#### Accomplishments

- One natural-language request can start a structured review across the queue.
- Findings survive navigation and appear at the exact lines that caused them.
- The scanner reads parsed declarations on changed lines instead of matching arbitrary text.
- Repeated reviews of the same pull-request version do not create duplicate work.
- The experience remains understandable and usable without WebMCP.

#### What we learned

WebMCP is most useful when a page exposes meaningful work, not every button. Civium only gives the agent two tools, but those tools are enough to review and organize an entire queue because the application supplies the right context.

We also learned that agent actions need visible consequences. Trust comes from seeing the row enter review, seeing the result count, and seeing exactly which findings still need a decision.

#### What's next

The publication path is connected to three frozen GitHub example pull requests through a minimally scoped GitHub App. Head-SHA staleness checks, client-side duplicate warnings, reviewer-controlled publication, persisted publication state, and anonymous rate limiting are active in the public deployment. Next, we will complete final browser testing and prepare the submission media.

Longer term, Civium could support additional review rules and repositories while preserving the same draft-first, human-approved model. Those capabilities are outside this hackathon demo.

## Testing instructions draft

1. Open `https://civium-code-review-demo.iutu-9524.chatgpt.site` in ChatGPT's in-app browser or Chrome 149+ with WebMCP enabled.
2. Read the two-point demo disclaimer and choose **Enter demo**.
3. On the pull-request queue, ask the browser agent: `Review all open pull requests.`
4. Confirm that every visible row enters a reviewing state and then shows its result.
5. Ask: `Show pull requests pending my action.`
6. Open a result with findings and verify that each Civium draft appears below its changed line.
7. Dismiss one pending finding and confirm that it disappears without creating a GitHub comment.
8. Approve another pending finding and follow **View comment on GitHub** to the real inline comment.

Expected test credentials: none, unless deployment access changes. If authentication is added, place judge-only credentials in Devpost's credential field, not in this repository.

## Judging-criteria alignment

### WebMCP Leverage

The project exposes non-trivial, stateful code-review operations with typed and constrained inputs. WebMCP coordinates multi-item work and changes the visible application state; it is not decorative metadata around a conventional demo.

Evidence to verify before submission:

- [x] Both tools are visible to ChatGPT's in-app browser.
- [x] A browser agent can review the full queue without DOM clicking.
- [x] Agent filtering uses current application context and visibly updates the queue.
- [x] Invalid pull-request and author inputs are rejected.

### Execution

The project provides a coherent landing page, review queue, persisted review lifecycle, inline findings, dismissal flow, and manual fallback.

Evidence to verify before submission:

- [x] The deployed golden path passes from a clean demo state in ChatGPT's in-app browser.
- [x] D1 data persists across requests and navigation.
- [x] The real example repository produces the locked expected findings.
- [x] All tests, lint, and production build pass at the submitted commit.

### Potential Impact

Civium addresses review noise and accountability for software teams adopting agentic tools. It lets agents prepare and organize work without publishing unreviewed conclusions under a person's name.

Evidence to show in the final demo:

- [x] One request starts multiple reviews.
- [x] Findings stay attached to the code that caused them.
- [x] Human approval and dismissal remain explicit.
- [x] Published comments identify the reviewer session and warn before potential duplicates while leaving the final decision to the reviewer.

### Creativity and Ambition

The central idea is a shared review surface: the agent orchestrates work through semantic tools while the reviewer controls judgment and publication. WebMCP is used to redesign the collaboration model, not merely automate navigation.

## URLs and form fields to complete

- Live application: `https://civium-code-review-demo.iutu-9524.chatgpt.site`
- Public source repository: `https://github.com/TerryZH/civium4codereview`
- YouTube demo: `[UPLOAD REQUIRED]`
- Repository license: `MIT`
- Entrant or team name: `[OWNER INPUT REQUIRED]`
- Team members: `[OWNER INPUT REQUIRED]`
- Testing credentials: `None expected`

## Submission media

The project thumbnail is `public/og.png`. The final narration, shot list, YouTube metadata, and capture checklist are prepared in `docs/submission-media-plan.md`. Record and upload only after the two clean golden-path rehearsals pass.

## Final accuracy and compliance gate

- [ ] Replace the remaining owner and upload placeholders.
- [x] Remove any claim that is not demonstrated by the submitted live build.
- [ ] Confirm the public repository contains no production Civium/PACT code, proprietary rules, secrets, fixture GitHub App private keys, or prior demo comments. Source and history scans are clean; three prior fixture comments still require authenticated deletion.
- [x] Confirm third-party code and assets are licensed for submission use. Use narration without third-party music.
- [x] Select and add an open-source license.
- [x] Verify the license is detected in the public repository's About section.
- [x] Verify the live URL is free to access throughout judging.
- [x] Verify the repository and deployment correspond to the same submitted source state.
- [ ] Submit before September 3, 2026 at 4:00 PM EDT.
- [ ] Freeze the Devpost entry, public repository, and live deployment throughout the judging period.
