# Civium Chrome Extension Preview

This unpacked Manifest V3 extension adds the Civium Companion to public GitHub pull-request lists and prepares draft findings on pull-request Conversation and **Files changed** pages. Conversation pages show actionable finding cards with file and line locations; Files changed pages place the same cards directly beside the affected lines. It is experimental and is not yet claimed by the demo website or submission materials.

## Install locally

1. Open `chrome://extensions`.
2. Enable **Developer mode**.
3. Choose **Load unpacked**.
4. Select this `extension` directory.
5. Open a public GitHub repository's pull-request list to use the Companion, or open a pull request to inspect its draft findings.

## Connect publishing

1. Open the extension's **Details**, then **Extension options**.
2. Enter the deployed Civium demo URL and grant access to that origin.
3. Configure the demo's GitHub App bindings for the repository you want to publish to.

Approve sends the exact finding and persistent reviewer alias to the demo backend. The backend accepts only its configured repository, verifies the finding against the current patch, and publishes through the GitHub App.

## Current boundary

- public GitHub repositories only;
- JavaScript and TypeScript files only;
- the first 100 changed files returned by GitHub;
- one deterministic rule for snake_case variable declarations on added lines;
- Companion commands to review visible pull requests and filter the current list;
- actionable draft summaries on Conversation pages and line-level cards on Files changed pages;
- a persistent anonymous reviewer session with review history scoped by session and repository;
- local draft rendering and dismissal;
- GitHub App publication through the configured Civium demo backend;
- no user GitHub authentication, WebMCP registration, or Chrome Web Store packaging.

The service worker performs the cross-origin GitHub API request because content scripts remain subject to the page's same-origin policy. All GitHub-derived text is inserted with DOM APIs and `textContent`; it is never interpreted as HTML.
