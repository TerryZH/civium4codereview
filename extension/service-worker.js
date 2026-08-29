'use strict';

importScripts('review.js');

const logPrefix = '[Civium extension]';
const githubSlug = /^[A-Za-z0-9_.-]+$/;
const reviewerSessionPattern = /^[A-Za-z]{4,32} [A-Za-z]{4,32}$/;
const serviceUrlStorageKey = 'civium-service-url';
const defaultServiceUrl = 'https://civium-code-review-demo.iutu-9524.chatgpt.site';
const githubHeaders = {
  Accept: 'application/vnd.github+json',
  'X-GitHub-Api-Version': '2026-03-10',
};

console.info(logPrefix, 'service worker loaded', { version: chrome.runtime.getManifest().version });

function repositoryFromUrl(url) {
  try {
    const match = new URL(url).pathname.match(/^\/([^/]+)\/([^/]+)\/(?:pulls\/?|pull\/\d+(?:\/(?:changes|files))?\/?)$/);
    if (!match) return null;
    return { owner: match[1], repository: match[2] };
  } catch {
    return null;
  }
}

function validRequestRepository(message, sender) {
  const repository = repositoryFromUrl(sender.url);
  return repository
    && githubSlug.test(repository.owner)
    && githubSlug.test(repository.repository)
    && repository.owner === message.owner
    && repository.repository === message.repository
    ? repository
    : null;
}

function validFindingRequest(message, sender) {
  const repository = validRequestRepository(message, sender);
  const finding = message.finding;
  return repository
    && Number.isInteger(message.pullNumber)
    && message.pullNumber > 0
    && reviewerSessionPattern.test(message.reviewerSession)
    && typeof finding?.headSha === 'string'
    && typeof finding?.path === 'string'
    && Number.isInteger(finding?.line)
    && typeof finding?.message === 'string'
    ? { repository, finding }
    : null;
}

async function reviewPublicPull(message, sender) {
  const repository = validRequestRepository(message, sender);
  if (!repository || !Number.isInteger(message.pullNumber) || message.pullNumber < 1) {
    return { error: 'The current page is not a supported GitHub pull request.' };
  }

  const baseUrl = `https://api.github.com/repos/${encodeURIComponent(repository.owner)}/${encodeURIComponent(repository.repository)}/pulls/${message.pullNumber}`;
  console.info(logPrefix, 'loading public pull request', { baseUrl });
  try {
    const [pullResponse, filesResponse] = await Promise.all([
      fetch(baseUrl, { headers: githubHeaders }),
      fetch(`${baseUrl}/files?per_page=100`, { headers: githubHeaders }),
    ]);
    console.info(logPrefix, 'GitHub API responded', {
      pullStatus: pullResponse.status,
      filesStatus: filesResponse.status,
    });
    if (!pullResponse.ok || !filesResponse.ok) {
      const rateLimited = [pullResponse, filesResponse].some((response) =>
        response.status === 403 && response.headers.get('x-ratelimit-remaining') === '0',
      );
      return {
        error: rateLimited
          ? 'GitHub’s public API rate limit was reached. Try again later.'
          : 'This public pull request could not be loaded.',
      };
    }
    const [pull, files] = await Promise.all([pullResponse.json(), filesResponse.json()]);
    console.info(logPrefix, 'public pull request loaded', { files: files.length, headSha: pull.head.sha });
    return { files, headSha: pull.head.sha };
  } catch (error) {
    console.error(logPrefix, 'GitHub request failed', error);
    return { error: 'GitHub could not be reached.' };
  }
}

async function publishFinding(message, sender) {
  const request = validFindingRequest(message, sender);
  if (!request) {
    return { error: 'The finding cannot be published from this page.' };
  }
  const { repository, finding } = request;

  const stored = await chrome.storage.local.get(serviceUrlStorageKey);
  const serviceUrl = stored[serviceUrlStorageKey] || defaultServiceUrl;

  try {
    const response = await fetch(`${serviceUrl}/api/extension/publish`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        owner: repository.owner,
        repository: repository.repository,
        pull_number: message.pullNumber,
        head_sha: finding.headSha,
        path: finding.path,
        line: finding.line,
        message: finding.message,
        reviewer_session: message.reviewerSession,
      }),
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) return { error: result.error ?? 'The finding could not be published.' };
    console.info(logPrefix, 'finding published', {
      pull: message.pullNumber,
      path: finding.path,
      line: finding.line,
      commentUrl: result.comment_url,
    });
    return { commentUrl: result.comment_url, publication: result.publication };
  } catch (error) {
    console.error(logPrefix, 'publishing service request failed', error);
    return { error: 'The Civium publishing service could not be reached.' };
  }
}

async function checkFindingDuplicate(message, sender) {
  const request = validFindingRequest(message, sender);
  if (!request) return { error: 'The finding cannot be checked from this page.' };
  const { repository, finding } = request;
  const url = `https://api.github.com/repos/${encodeURIComponent(repository.owner)}/${encodeURIComponent(repository.repository)}/pulls/${message.pullNumber}/comments?per_page=100`;
  try {
    const response = await fetch(url, { headers: githubHeaders });
    if (!response.ok) return { error: 'Could not check GitHub for an existing comment. Try again.' };
    const comments = await response.json();
    return { duplicate: self.CiviumReview.hasEquivalentFindingComment(finding, comments) };
  } catch (error) {
    console.error(logPrefix, 'duplicate check failed', error);
    return { error: 'Could not check GitHub for an existing comment. Try again.' };
  }
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  const handler = message?.type === 'review-public-pull'
    ? reviewPublicPull
    : message?.type === 'check-finding-duplicate'
      ? checkFindingDuplicate
    : message?.type === 'publish-finding'
      ? publishFinding
      : null;
  if (!handler) return false;

  void handler(message, sender)
    .then(sendResponse)
    .catch((error) => {
      console.error(logPrefix, 'request failed', error);
      sendResponse({ error: 'The extension request failed.' });
    });
  return true;
});
