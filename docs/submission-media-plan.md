# Civium Submission Media Plan

## YouTube metadata

**Title:** Civium Systems for Code Review — WebMCP Challenge Demo

**Description:**

Civium turns a pull-request queue into a shared workspace for a reviewer and an agent. WebMCP lets an agent start structured reviews and organize the queue, while every finding stays a private inline draft until a person dismisses or approves it.

Live demo: https://civium-code-review-demo.iutu-9524.chatgpt.site

Source: https://github.com/TerryZH/civium4codereview

## Recording target

- Maximum: 2 minutes 45 seconds, leaving margin below Devpost's three-minute limit.
- Record at 1440p or 1080p with readable browser zoom.
- Use voice narration only; do not add copyrighted music.
- Keep the browser console, credentials, extension settings, and private tabs out of frame.

## Script and shot list

### 0:00–0:20 — Problem and promise

Show the Civium landing page, then enter the demo.

> Code review needs coverage, but publishing noisy AI comments removes human judgment. Civium splits the job cleanly: the agent prepares the review, and the reviewer decides what gets published.

### 0:20–0:55 — WebMCP reviews the queue

Open the pull-request queue. Ask the browser agent to call `review_pull_request` for all three open pull requests. Show the rows resolving to Clean, one pending finding, and two pending findings.

> The page exposes constrained WebMCP tools instead of making the agent guess at the interface. One request reviews the full queue, and every result is reflected in the same state the reviewer sees.

### 0:55–1:15 — Context-aware filtering

Ask the agent to call `set_pull_request_filter` with `needs_action`. Show only the two pull requests with pending findings.

> The agent can also organize the queue using application context, bringing forward only the reviews that need a human decision.

### 1:15–1:55 — Inline draft and human decision

Open pull request 2. Show the finding directly below the violating line. Dismiss one finding only if using pull request 3; otherwise approve the pull request 2 finding.

> Findings stay attached to the code that caused them. They are private drafts: dismiss removes one without contacting GitHub, while approve is an explicit human action.

### 1:55–2:25 — Real GitHub publication

Approve the pull request 2 finding. If the duplicate warning appears, explain it and choose to continue only for the final recording. Follow **View comment on GitHub** and show the inline comment with the two-word reviewer-session attribution.

> Before posting, Civium warns about a potential duplicate and leaves the final choice to the reviewer. The backend verifies the current commit and finding, then publishes the real inline GitHub comment with visible session attribution.

### 2:25–2:45 — Close

Return to the Civium queue or landing page.

> WebMCP provides reliable agent coordination. Civium keeps context, judgment, and accountability with the person. AI prepares the review. Humans make the call.

## Capture checklist

- Start from a fresh browser session and an empty Civium demo state.
- Confirm the three fixture pull requests still have the locked head SHAs.
- Confirm the live site exposes both WebMCP tools.
- Confirm review results are exactly Clean, 1 pending, and 2 pending.
- Confirm the needs-action filter leaves exactly two rows.
- Confirm inline findings are positioned beside the violating lines.
- Confirm Dismiss creates no GitHub comment.
- Confirm Approve creates a real inline comment and exposes its GitHub link.
- Keep the final video public on YouTube and under three minutes.

## Prepared stills

- `docs/media/review-queue.png` — reviewed queue with visible result states.
- `docs/media/inline-finding.png` — finding rendered beside the violating line.
