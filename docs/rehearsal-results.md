# Rehearsal Results — August 29, 2026

## Deployed browser rehearsal

Environment: public ChatGPT Site in ChatGPT's in-app browser, immediately after a full D1 demo-state reset.

- The queue loaded with three **Not reviewed** rows and no console errors.
- The favicon loaded from `/icon.svg`.
- `review_pull_request` and `set_pull_request_filter` were both registered through WebMCP.
- Invalid pull-request and author inputs were rejected.
- Three WebMCP review calls completed with the locked results: Clean, 1 pending, and 2 pending.
- The needs-action filter left exactly two visible rows.
- Pull request 3 rendered two findings directly beside lines 2 and 3.
- Dismissing one finding removed it without changing the GitHub comment count.
- Pull request 2 detected the existing equivalent GitHub comments, displayed the duplicate confirmation, and kept the finding pending when confirmation was cancelled.

## Second isolated-session rehearsal

Environment: public deployment using a new valid reviewer-session ID against the same production APIs.

- Review creation succeeded for pull requests 1, 2, and 3.
- Finding retrieval returned the locked counts `[0, 1, 2]`.
- Pending-only dismissal succeeded.

This second pass verifies session isolation and server behavior. A second full browser-profile pass remains for the recording operator because only one browser profile was connected during automated rehearsal.

## Release checks

- 30 automated tests pass.
- Lint and production build pass.
- Package audit reports zero known vulnerabilities.
- Public repository is MIT-licensed and matches the deployed source.
- Working-tree and full-history scans found no credential patterns or production Civium/PACT source.
- Three old Civium bot comments on fixture pull request 2 remain to be deleted from an authenticated GitHub session before recording.
