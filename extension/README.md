# Civium Chrome Extension Companion

This optional Manifest V3 companion adds Civium to public GitHub pull-request lists and prepares draft findings for pull requests. Conversation pages show a reminder linking to **Files changed**, where finding cards appear directly beside the affected lines. The hosted WebMCP demo remains the canonical judge path; this package previews the future GitHub-native experience.

## Install locally

1. Use this directory directly, or extract `releases/civium-code-review-preview-0.5.7.zip` from the repository root.
2. Open `chrome://extensions`.
3. Enable **Developer mode**.
4. Choose **Load unpacked**.
5. Select the extracted `extension` directory.
6. Open a public GitHub repository's pull-request list to use the Companion, or open a pull request to inspect its draft findings.

## Publishing

Approve uses the deployed Civium demo automatically. Extension options can override the service URL for development.

Approve sends the exact finding and persistent reviewer alias to the demo backend. The backend accepts only its configured repository, verifies the finding against the current patch, and publishes through the GitHub App.

## Current boundary

- public GitHub repositories only;
- JavaScript and TypeScript files only;
- the first 100 changed files returned by GitHub;
- one deterministic rule for snake_case variable declarations on added lines;
- Companion commands to review visible pull requests and filter the current list;
- a review reminder on Conversation pages and line-level finding cards on Files changed pages;
- a persistent anonymous reviewer session with review history scoped by session and repository;
- local draft rendering and dismissal;
- GitHub App publication through the configured Civium demo backend;
- no user GitHub authentication, WebMCP registration, or Chrome Web Store distribution.

The service worker performs the cross-origin GitHub API request because content scripts remain subject to the page's same-origin policy. All GitHub-derived text is inserted with DOM APIs and `textContent`; it is never interpreted as HTML.
