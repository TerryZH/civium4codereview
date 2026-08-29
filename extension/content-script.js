'use strict';

const logPrefix = '[Civium extension]';
let currentPullKey = '';
let currentRepositoryKey = '';
let reportedPageMode = '';
let reviewResult = null;
let renderTimer;
let companionWorking = false;
let pullFilter = { mode: 'all' };
let reviewerSession = '';
let reviewerSessionPromise;
let repositoryLoadPromise = Promise.resolve();
const dismissed = new Set();
const pullStates = new Map();
const reviewerSessionStorageKey = 'civium-reviewer-session';
const publishedFindings = new Map();
const publishingFindings = new Set();
const publishErrors = new Map();

console.info(logPrefix, 'content script loaded', {
  version: chrome.runtime.getManifest().version,
  page: location.href,
  reviewEngine: Boolean(self.CiviumReview),
});

function repositoryFromLocation() {
  const match = location.pathname.match(/^\/([^/]+)\/([^/]+)\/(?:pulls\/?|pull\/\d+(?:\/(?:changes|files))?\/?)$/);
  return match ? { owner: match[1], repository: match[2] } : null;
}

function pullFromLocation() {
  return self.CiviumReview.pullFromPath(location.pathname);
}

function isPullList() {
  return /^\/[^/]+\/[^/]+\/pulls\/?$/.test(location.pathname);
}

function findingKey(finding) {
  return `${finding.path}:${finding.line}:${finding.name}`;
}

function createSessionBadge() {
  const badge = document.createElement('div');
  badge.className = 'civium-extension-session';
  const label = document.createElement('span');
  label.textContent = 'Reviewer session';
  const name = document.createElement('strong');
  name.dataset.civiumReviewerSession = '';
  name.textContent = reviewerSession || 'Assigning…';
  const note = document.createElement('small');
  note.textContent = 'Remembered in this browser.';
  badge.append(label, name, note);
  return badge;
}

function renderReviewerSession() {
  document.querySelectorAll('[data-civium-reviewer-session]')
    .forEach((element) => { element.textContent = reviewerSession || 'Assigning…'; });
}

function ensureReviewerSession() {
  reviewerSessionPromise ??= (async () => {
    try {
      const stored = await chrome.storage.local.get(reviewerSessionStorageKey);
      reviewerSession = self.CiviumReview.isReviewerSessionName(stored[reviewerSessionStorageKey])
        ? stored[reviewerSessionStorageKey]
        : self.CiviumReview.reviewerSessionName(crypto.getRandomValues(new Uint8Array(4)));
      await chrome.storage.local.set({ [reviewerSessionStorageKey]: reviewerSession });
    } catch (error) {
      reviewerSession = self.CiviumReview.reviewerSessionName(crypto.getRandomValues(new Uint8Array(4)));
      console.warn(logPrefix, 'could not persist the reviewer session', error);
    }
    renderReviewerSession();
    console.info(logPrefix, 'reviewer session ready', { reviewerSession });
    return reviewerSession;
  })();
  return reviewerSessionPromise;
}

function removeReviewUi() {
  document.querySelectorAll('[data-civium-extension="panel"], [data-civium-extension="finding"]')
    .forEach((element) => element.remove());
}

function removeCompanionUi() {
  document.querySelectorAll('[data-civium-filtered]').forEach((row) => {
    row.hidden = false;
    delete row.dataset.civiumFiltered;
  });
  document.querySelectorAll('[data-civium-extension="companion"], [data-civium-extension="review-state"]')
    .forEach((element) => element.remove());
}

function createPanel() {
  const panel = document.createElement('section');
  panel.className = 'civium-extension-panel';
  panel.dataset.civiumExtension = 'panel';
  panel.setAttribute('aria-live', 'polite');

  const mark = document.createElement('span');
  mark.className = 'civium-extension-mark';
  mark.textContent = 'C';
  const copy = document.createElement('div');
  const title = document.createElement('strong');
  title.dataset.civiumTitle = '';
  title.textContent = 'Civium extension preview';
  const status = document.createElement('p');
  status.dataset.civiumStatus = '';
  status.textContent = 'Reviewing this public pull request…';
  const fallback = document.createElement('div');
  fallback.dataset.civiumFallback = '';
  copy.append(title, status, fallback);
  panel.append(mark, copy, createSessionBadge());

  const target = document.querySelector('main') ?? document.body;
  target.prepend(panel);
  return panel;
}

function panel() {
  return document.querySelector('[data-civium-extension="panel"]') ?? createPanel();
}

function fileContainer(path) {
  const modern = [...document.querySelectorAll('[aria-label^="Diff for: "]')]
    .find((element) => self.CiviumReview.modernDiffPath(element.getAttribute('aria-label')) === path);
  if (modern) return modern;

  const markers = [...document.querySelectorAll('[data-file-path], [data-tagsearch-path], [data-path]')]
    .filter((element) =>
      ['data-file-path', 'data-tagsearch-path', 'data-path']
        .some((attribute) => element.getAttribute(attribute) === path),
    );
  return markers.find((element) => element.querySelector('[data-line-number]'))
    ?? markers.map((element) => element.closest('[data-file-path], [data-tagsearch-path], .file'))
      .find((element) => element?.querySelector('[data-line-number]'));
}

function lineRow(container, line) {
  const modern = [...container.querySelectorAll('[data-line-anchor]')]
    .find((element) => self.CiviumReview.modernDiffLine(element.getAttribute('data-line-anchor')) === line);
  if (modern) return modern.closest('tr, [role="row"], [data-testid="diff-line"], .diff-line-row');

  const candidates = [...container.querySelectorAll('[data-line-number]')]
    .filter((element) => element.getAttribute('data-line-number') === String(line));
  const lineNumber = candidates.find((element) => element.classList.contains('blob-num-addition'))
    ?? candidates.at(-1);
  return lineNumber?.closest('tr, [role="row"], [data-testid="diff-line"], .diff-line-row') ?? null;
}

function createFindingCard(finding, wrapper) {
  const key = findingKey(finding);
  const publishedUrl = publishedFindings.get(key);
  const card = document.createElement('article');
  card.className = 'civium-extension-finding';
  card.setAttribute('role', 'note');

  const header = document.createElement('header');
  const mark = document.createElement('span');
  mark.className = 'civium-extension-mark';
  mark.textContent = 'C';
  const title = document.createElement('strong');
  title.textContent = publishedUrl ? 'Civium published' : 'Civium draft';
  const label = document.createElement('span');
  label.className = 'civium-extension-label';
  label.textContent = publishedUrl ? 'Published' : 'Extension preview';
  header.append(mark, title, label);

  const message = document.createElement('p');
  message.textContent = finding.message;
  const footer = document.createElement('footer');
  const note = document.createElement('span');
  note.textContent = 'Demo rule: snake_case variable declarations only.';
  const actions = document.createElement('div');
  actions.className = 'civium-extension-finding-actions';
  if (publishedUrl) {
    const link = document.createElement('a');
    link.href = publishedUrl;
    link.target = '_blank';
    link.rel = 'noreferrer';
    link.textContent = 'View comment on GitHub ↗';
    actions.append(link);
  } else {
    const approve = document.createElement('button');
    approve.type = 'button';
    approve.disabled = publishingFindings.has(key);
    approve.textContent = publishingFindings.has(key) ? 'Publishing…' : 'Approve';
    approve.addEventListener('click', () => void approveFinding(finding, wrapper));
    const dismiss = document.createElement('button');
    dismiss.type = 'button';
    dismiss.disabled = publishingFindings.has(key);
    dismiss.textContent = 'Dismiss';
    dismiss.addEventListener('click', () => {
      dismissed.add(key);
      wrapper.remove();
      persistCurrentReviewState();
      renderFindings();
    });
    actions.append(approve, dismiss);
    const publishError = publishErrors.get(key);
    if (publishError) {
      const error = document.createElement('small');
      error.setAttribute('role', 'alert');
      error.textContent = publishError;
      actions.append(error);
    }
  }
  footer.append(note, actions);
  card.append(header, message, footer);
  return card;
}

function replaceFindingCard(finding, wrapper) {
  wrapper.querySelector('.civium-extension-finding')?.replaceWith(createFindingCard(finding, wrapper));
}

function persistCurrentReviewState() {
  const pull = pullFromLocation();
  if (!pull || !reviewResult) return;
  const pendingFindingCount = reviewResult.findings.filter((finding) => {
    const key = findingKey(finding);
    return !dismissed.has(key) && !publishedFindings.has(key);
  }).length;
  pullStates.set(pull.pullNumber, {
    status: 'complete',
    findingCount: pendingFindingCount,
    reviewResult,
    dismissedFindingKeys: [...dismissed],
    publishedFindings: Object.fromEntries(publishedFindings),
  });
  void persistPullStates(`${pull.owner}/${pull.repository}`);
}

async function approveFinding(finding, wrapper) {
  const pull = pullFromLocation();
  const key = findingKey(finding);
  if (!pull || publishingFindings.has(key)) return;
  publishingFindings.add(key);
  publishErrors.delete(key);
  replaceFindingCard(finding, wrapper);
  try {
    const request = {
      ...pull,
      reviewerSession: await ensureReviewerSession(),
      finding: {
        headSha: reviewResult?.headSha,
        path: finding.path,
        line: finding.line,
        message: finding.message,
      },
    };
    const duplicate = await chrome.runtime.sendMessage({
      type: 'check-finding-duplicate',
      ...request,
    });
    if (duplicate?.error) {
      publishErrors.set(key, duplicate.error);
      return;
    }
    if (duplicate?.duplicate && !confirm(
      'A matching inline comment already exists on GitHub. Publish another comment anyway?',
    )) return;

    const response = await chrome.runtime.sendMessage({ type: 'publish-finding', ...request });
    if (response?.error || typeof response?.commentUrl !== 'string') {
      publishErrors.set(key, response?.error ?? 'The finding could not be published.');
    } else {
      publishedFindings.set(key, response.commentUrl);
      persistCurrentReviewState();
    }
  } catch (error) {
    console.error(logPrefix, 'could not publish finding', error);
    publishErrors.set(key, 'The finding could not be published.');
  } finally {
    publishingFindings.delete(key);
    replaceFindingCard(finding, wrapper);
    renderFindings();
  }
}

function insertFinding(finding) {
  const key = findingKey(finding);
  const existing = [...document.querySelectorAll('[data-civium-finding]')]
    .find((element) => element.dataset.civiumFinding === key);
  if (existing) return true;

  const container = fileContainer(finding.path);
  const row = container && lineRow(container, finding.line);
  if (!row) return false;

  const wrapper = document.createElement(row.tagName === 'TR' ? 'tr' : 'div');
  wrapper.className = 'civium-extension-row';
  wrapper.dataset.civiumExtension = 'finding';
  wrapper.dataset.civiumFinding = key;
  if (wrapper.tagName === 'TR') {
    const cell = document.createElement('td');
    cell.colSpan = Math.max(row.children.length, 3);
    cell.append(createFindingCard(finding, wrapper));
    wrapper.append(cell);
  } else {
    wrapper.append(createFindingCard(finding, wrapper));
  }
  row.after(wrapper);
  return true;
}

function renderFindings() {
  if (!reviewResult) return;
  const pull = pullFromLocation();
  const active = reviewResult.findings.filter((finding) => !dismissed.has(findingKey(finding)));
  const pending = active.filter((finding) => !publishedFindings.has(findingKey(finding)));
  const missing = pull?.view === 'files'
    ? active.filter((finding) => !insertFinding(finding))
    : [];
  const root = panel();
  const title = root.querySelector('[data-civium-title]');
  const status = root.querySelector('[data-civium-status]');
  const fallback = root.querySelector('[data-civium-fallback]');
  fallback.replaceChildren();
  if (pull?.view === 'conversation') {
    const reminder = self.CiviumReview.conversationReminder(pending.length);
    title.textContent = reminder.title;
    status.textContent = reminder.message;
    if (reminder.action) {
      const link = document.createElement('a');
      link.className = 'civium-extension-reminder-link';
      link.href = `/${pull.owner}/${pull.repository}/pull/${pull.pullNumber}/changes`;
      link.textContent = reminder.action;
      fallback.append(link);
    }
    return;
  }
  title.textContent = 'Civium extension preview';
  status.textContent = pending.length
    ? `${pending.length} draft finding${pending.length === 1 ? '' : 's'} from ${reviewResult.filesReviewed} supported file${reviewResult.filesReviewed === 1 ? '' : 's'}.`
    : `Review complete across ${reviewResult.filesReviewed} supported file${reviewResult.filesReviewed === 1 ? '' : 's'} — no draft findings remain.`;
  if (missing.length) {
    const note = document.createElement('small');
    note.textContent = 'Waiting for GitHub to render these diff lines:';
    const list = document.createElement('ul');
    for (const finding of missing) {
      const item = document.createElement('li');
      item.textContent = `${finding.path}:${finding.line} — ${finding.message}`;
      list.append(item);
    }
    fallback.append(note, list);
  }
}

function pullListItems() {
  const repository = repositoryFromLocation();
  if (!repository || !isPullList()) return [];

  // ponytail: review the current GitHub page only; add API pagination when cross-page queues matter.
  const pulls = [];
  const seen = new Set();
  for (const link of document.querySelectorAll('a[href]')) {
    const parts = new URL(link.href, location.href).pathname.split('/').filter(Boolean);
    if (
      parts.length !== 4
      || parts[0] !== repository.owner
      || parts[1] !== repository.repository
      || parts[2] !== 'pull'
      || !/^\d+$/.test(parts[3])
    ) continue;

    const pullNumber = Number(parts[3]);
    if (seen.has(pullNumber)) continue;
    const row = link.closest('.js-issue-row, [id^="issue_"], [data-testid*="issue-row"], .Box-row, article, li');
    if (!row) continue;
    const authorLink = row.querySelector('a[data-hovercard-type="user"]');
    const author = authorLink?.textContent.trim()
      || row.textContent.match(/\bby\s+([A-Za-z0-9](?:[A-Za-z0-9-]{0,38}))/i)?.[1];
    if (!author) continue;

    seen.add(pullNumber);
    pulls.push({ pullNumber, author, link, row });
  }
  return pulls;
}

function setCompanionReply(message, working = false) {
  companionWorking = working;
  const root = document.querySelector('[data-civium-extension="companion"]');
  if (!root) return;
  root.querySelector('[data-civium-companion-reply]').textContent = message;
  root.querySelector('[data-civium-companion-presence]').textContent = working ? 'Working' : 'Ready';
  const input = root.querySelector('input');
  root.querySelector('form button').disabled = working || !input.value.trim();
}

function setCompanionPrompt(prompt) {
  const root = document.querySelector('[data-civium-extension="companion"]');
  if (!root) return;
  const input = root.querySelector('input');
  input.value = prompt;
  input.focus();
  root.querySelector('form button').disabled = companionWorking || !prompt.trim();
}

function createCompanion() {
  const root = document.createElement('section');
  root.className = 'civium-extension-companion';
  root.dataset.civiumExtension = 'companion';
  root.setAttribute('aria-label', 'Civium Companion');

  const header = document.createElement('header');
  const mark = document.createElement('span');
  mark.className = 'civium-extension-mark';
  mark.textContent = 'C';
  const identity = document.createElement('div');
  const title = document.createElement('strong');
  title.textContent = 'Civium Companion';
  const subtitle = document.createElement('p');
  subtitle.textContent = 'Public repository review assistant';
  identity.append(title, subtitle);
  const presence = document.createElement('span');
  presence.className = 'civium-extension-presence';
  const presenceDot = document.createElement('i');
  presenceDot.setAttribute('aria-hidden', 'true');
  const presenceText = document.createElement('span');
  presenceText.dataset.civiumCompanionPresence = '';
  presenceText.textContent = 'Ready';
  presence.append(presenceDot, presenceText);
  header.append(mark, identity, createSessionBadge(), presence);

  const reply = document.createElement('p');
  reply.className = 'civium-extension-reply';
  reply.dataset.civiumCompanionReply = '';
  reply.setAttribute('aria-live', 'polite');
  reply.textContent = 'Ask me to review every open pull request, show the ones needing action, or filter by author.';

  const form = document.createElement('form');
  const input = document.createElement('input');
  input.type = 'text';
  input.setAttribute('aria-label', 'Message Civium Companion');
  input.placeholder = 'Review all open pull requests.';
  const send = document.createElement('button');
  send.type = 'submit';
  send.disabled = true;
  send.textContent = 'Send →';
  input.addEventListener('input', () => { send.disabled = companionWorking || !input.value.trim(); });
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!companionWorking && input.value.trim()) void askCompanion(input.value.trim());
  });
  form.append(input, send);

  const suggestions = document.createElement('div');
  suggestions.className = 'civium-extension-suggestions';
  const suggestionsTitle = document.createElement('span');
  suggestionsTitle.textContent = 'Try an example';
  const suggestionsList = document.createElement('div');
  suggestionsList.dataset.civiumCompanionSuggestions = '';
  suggestions.append(suggestionsTitle, suggestionsList);

  root.append(header, reply, form, suggestions);
  (document.querySelector('main') ?? document.body).prepend(root);
  return root;
}

function renderSuggestions(root, pulls) {
  const list = root.querySelector('[data-civium-companion-suggestions]');
  const exampleAuthor = pulls.find((pull) => pull.author)?.author ?? '';
  if (list.dataset.author === exampleAuthor) return;
  list.dataset.author = exampleAuthor;
  list.replaceChildren();

  const prompts = [
    'Review all open pull requests.',
    'Show pull requests pending my action.',
    ...(exampleAuthor ? [`Show pull requests created by ${exampleAuthor}.`] : []),
    'Show all pull requests.',
  ];
  for (const prompt of prompts) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = prompt.replace(/\.$/, '');
    button.addEventListener('click', () => setCompanionPrompt(prompt));
    list.append(button);
  }
}

async function restorePullStates(repositoryKey, sessionName) {
  try {
    const storageKey = self.CiviumReview.reviewHistoryStorageKey(sessionName, repositoryKey);
    const legacyKey = `review-states:${repositoryKey}`;
    const stored = await chrome.storage.local.get([storageKey, legacyKey]);
    if (repositoryKey !== currentRepositoryKey) return;
    const savedStates = stored[storageKey] ?? stored[legacyKey];
    for (const [pullNumber, state] of self.CiviumReview.reviewStateEntries(savedStates)) {
      if (!pullStates.has(pullNumber)) pullStates.set(pullNumber, state);
    }
    if (stored[storageKey] === undefined && savedStates !== undefined) {
      await chrome.storage.local.set({ [storageKey]: savedStates });
    }
    if (isPullList()) renderPullList();
  } catch (error) {
    console.warn(logPrefix, 'could not restore review states', error);
  }
}

async function persistPullStates(repositoryKey) {
  const states = Object.fromEntries(pullStates);
  try {
    const sessionName = await ensureReviewerSession();
    await chrome.storage.local.set({
      [self.CiviumReview.reviewHistoryStorageKey(sessionName, repositoryKey)]: states,
    });
  } catch (error) {
    console.warn(logPrefix, 'could not save review states', error);
  }
}

function selectRepository(repositoryKey) {
  if (repositoryKey !== currentRepositoryKey) {
    currentRepositoryKey = repositoryKey;
    pullFilter = { mode: 'all' };
    pullStates.clear();
    repositoryLoadPromise = ensureReviewerSession()
      .then((sessionName) => restorePullStates(repositoryKey, sessionName));
  }
  return repositoryLoadPromise;
}

function renderPullState(pull) {
  const selector = `[data-civium-extension="review-state"][data-pull-number="${pull.pullNumber}"]`;
  const control = pull.row.querySelector(selector) ?? document.createElement('span');
  control.className = 'civium-extension-review-state';
  control.dataset.civiumExtension = 'review-state';
  control.dataset.pullNumber = String(pull.pullNumber);
  control.title = 'Civium review result';
  control.replaceChildren();

  const state = pullStates.get(pull.pullNumber) ?? { status: 'idle', findingCount: 0 };
  if (state.status === 'reviewing') {
    control.textContent = 'Reviewing…';
  } else if (state.status === 'complete') {
    control.classList.add(state.findingCount ? 'has-findings' : 'clean');
    control.textContent = state.findingCount
      ? `● ${state.findingCount} finding${state.findingCount === 1 ? '' : 's'}`
      : '✓ Clean';
  } else {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = state.status === 'failed' ? 'Retry' : 'Review';
    button.setAttribute('aria-label', `${button.textContent} pull request ${pull.pullNumber} with Civium`);
    button.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      void reviewPull(pull);
    });
    control.append(button);
  }

  if (!control.isConnected) pull.link.insertAdjacentElement('afterend', control);
}

function applyPullFilter(pulls) {
  for (const pull of pulls) {
    const state = pullStates.get(pull.pullNumber);
    const visible = pullFilter.mode === 'all'
      || (pullFilter.mode === 'author' && pull.author === pullFilter.author)
      || (pullFilter.mode === 'needs_action' && state?.status === 'complete' && state.findingCount > 0);
    pull.row.hidden = !visible;
    if (visible) delete pull.row.dataset.civiumFiltered;
    else pull.row.dataset.civiumFiltered = '';
  }
}

async function reviewPull(pull) {
  const repository = repositoryFromLocation();
  if (!repository) return false;
  pullStates.set(pull.pullNumber, { status: 'reviewing', findingCount: 0 });
  renderPullState(pull);
  try {
    const response = await chrome.runtime.sendMessage({
      type: 'review-public-pull',
      ...repository,
      pullNumber: pull.pullNumber,
    });
    if (response?.error) throw new Error(response.error);
    const result = {
      ...self.CiviumReview.reviewPullFiles(Array.isArray(response?.files) ? response.files : []),
      headSha: response.headSha,
    };
    pullStates.set(pull.pullNumber, {
      status: 'complete',
      findingCount: result.findings.length,
      reviewResult: result,
    });
    console.info(logPrefix, 'pull-list review complete', {
      pull: pull.pullNumber,
      findings: result.findings.length,
    });
    return true;
  } catch (error) {
    pullStates.set(pull.pullNumber, { status: 'failed', findingCount: 0 });
    console.error(logPrefix, 'pull-list review failed', { pull: pull.pullNumber, error });
    return false;
  } finally {
    renderPullState(pull);
    applyPullFilter(pullListItems());
    void persistPullStates(`${repository.owner}/${repository.repository}`);
  }
}

async function askCompanion(prompt) {
  const root = document.querySelector('[data-civium-extension="companion"]');
  const pulls = pullListItems();
  const action = self.CiviumReview.requestNextAction(prompt, pulls);
  if (action.kind === 'unknown') {
    setCompanionReply('For this preview, AI is not connected. Try one of the examples below.');
    return;
  }

  root.querySelector('input').value = '';
  if (action.kind === 'review_all') {
    setCompanionReply('Reviewing all open pull requests…', true);
    const results = await Promise.all(pulls.map(reviewPull));
    const failures = results.filter((success) => !success).length;
    setCompanionReply(failures
      ? `Reviewed ${results.length - failures} pull requests; ${failures} failed.`
      : 'Done — review results are ready below.');
    return;
  }

  pullFilter = action.kind === 'filter_author'
    ? { mode: 'author', author: action.author }
    : { mode: action.kind === 'filter_needs_action' ? 'needs_action' : 'all' };
  applyPullFilter(pulls);
  setCompanionReply(action.kind === 'filter_author'
    ? `Showing pull requests created by ${action.author}.`
    : action.kind === 'filter_needs_action'
      ? 'Showing completed reviews that need your action.'
      : 'Showing all open pull requests.');
}

function renderPullList() {
  const repository = repositoryFromLocation();
  if (!repository) return;
  const key = `${repository.owner}/${repository.repository}`;
  void selectRepository(key);

  const pulls = pullListItems();
  const root = document.querySelector('[data-civium-extension="companion"]') ?? createCompanion();
  const list = pulls[0]?.row.closest('.Box, [data-testid*="issues-list"]');
  if (list && root.nextElementSibling !== list) list.before(root);
  renderSuggestions(root, pulls);
  for (const pull of pulls) renderPullState(pull);
  applyPullFilter(pulls);
}

async function reviewCurrentPage() {
  if (isPullList()) {
    currentPullKey = '';
    reviewResult = null;
    dismissed.clear();
    removeReviewUi();
    renderPullList();
    if (reportedPageMode !== 'list') {
      reportedPageMode = 'list';
      console.info(logPrefix, 'Civium Companion ready', { pulls: pullListItems().length });
    }
    return;
  }

  removeCompanionUi();
  const pull = pullFromLocation();
  if (!pull) {
    currentPullKey = '';
    reviewResult = null;
    dismissed.clear();
    removeReviewUi();
    if (reportedPageMode !== 'idle') {
      reportedPageMode = 'idle';
      console.info(logPrefix, 'idle: open the pull request Files changed tab to run a review', {
        page: location.href,
      });
    }
    return;
  }

  reportedPageMode = pull.view;
  const key = `${pull.owner}/${pull.repository}#${pull.pullNumber}:${pull.view}`;
  if (key === currentPullKey) {
    renderFindings();
    return;
  }

  currentPullKey = key;
  reviewResult = null;
  dismissed.clear();
  publishedFindings.clear();
  publishingFindings.clear();
  publishErrors.clear();
  removeReviewUi();
  const root = createPanel();
  root.querySelector('[data-civium-status]').textContent = 'Checking for a previous review…';
  const repositoryKey = `${pull.owner}/${pull.repository}`;
  await selectRepository(repositoryKey);
  if (key !== currentPullKey) return;

  const savedState = pullStates.get(pull.pullNumber);
  if (savedState?.reviewResult) {
    reviewResult = savedState.reviewResult;
    for (const findingKey of savedState.dismissedFindingKeys ?? []) dismissed.add(findingKey);
    for (const [findingKey, commentUrl] of Object.entries(savedState.publishedFindings ?? {})) {
      if (typeof commentUrl === 'string') publishedFindings.set(findingKey, commentUrl);
    }
    console.info(logPrefix, 'restored previous review', {
      pull: key,
      reviewerSession,
      findings: reviewResult.findings.length,
    });
    renderFindings();
    return;
  }

  console.info(logPrefix, 'starting review', { pull: key, reviewerSession });
  root.querySelector('[data-civium-status]').textContent = 'Reviewing this public pull request…';
  let response;
  try {
    response = await chrome.runtime.sendMessage({ type: 'review-public-pull', ...pull });
  } catch (error) {
    console.error(logPrefix, 'could not contact the service worker', error);
    root.querySelector('[data-civium-status]').textContent = 'The extension could not start this review. Reload the page and try again.';
    return;
  }
  if (key !== currentPullKey) return;
  if (response?.error) {
    console.warn(logPrefix, 'review failed', { pull: key, error: response.error });
    root.querySelector('[data-civium-status]').textContent = response.error;
    return;
  }
  reviewResult = {
    ...self.CiviumReview.reviewPullFiles(Array.isArray(response?.files) ? response.files : []),
    headSha: response.headSha,
  };
  pullStates.set(pull.pullNumber, {
    status: 'complete',
    findingCount: reviewResult.findings.length,
    reviewResult,
  });
  void persistPullStates(repositoryKey);
  console.info(logPrefix, 'review complete', {
    pull: key,
    findings: reviewResult.findings.length,
    filesReviewed: reviewResult.filesReviewed,
    filesSkipped: reviewResult.filesSkipped,
  });
  renderFindings();
}

function scheduleReview() {
  clearTimeout(renderTimer);
  renderTimer = setTimeout(() => void reviewCurrentPage(), 200);
}

new MutationObserver((mutations) => {
  if (mutations.some((mutation) =>
    !(mutation.target instanceof Element && mutation.target.closest('[data-civium-extension]')),
  )) scheduleReview();
}).observe(document.body, { childList: true, subtree: true });
scheduleReview();
