'use strict';

const firstStarts = [
  'Amber', 'Azure', 'Cedar', 'Coral', 'Ember', 'Golden', 'Indigo', 'Ivory',
  'Jade', 'Lunar', 'Maple', 'Misty', 'Nova', 'Olive', 'Silver', 'Solar',
];
const firstEnds = [
  'bright', 'brave', 'calm', 'clever', 'crisp', 'gentle', 'keen', 'kind',
  'light', 'lucky', 'merry', 'nimble', 'quiet', 'rapid', 'steady', 'swift',
];
const secondStarts = [
  'Badger', 'Falcon', 'Fox', 'Heron', 'Lynx', 'Otter', 'Owl', 'Panda',
  'Raven', 'Robin', 'Tiger', 'Whale', 'Wolf', 'Wren', 'Yak', 'Zebra',
];
const secondEnds = [
  'bay', 'brook', 'crest', 'field', 'glen', 'grove', 'harbor', 'hill',
  'lake', 'marsh', 'peak', 'pine', 'ridge', 'shore', 'vale', 'wood',
];
const sessionAttribution = /\n\n_Civium reviewer session: \*\*[^\n*]+\*\*_\s*$/;

function reviewerSessionName(bytes) {
  if (bytes.length < 4) throw new Error('Four random bytes are required.');
  return `${firstStarts[bytes[0] % firstStarts.length]}${firstEnds[bytes[1] % firstEnds.length]} ${secondStarts[bytes[2] % secondStarts.length]}${secondEnds[bytes[3] % secondEnds.length]}`;
}

function isReviewerSessionName(value) {
  return typeof value === 'string' && /^[A-Za-z]{4,32} [A-Za-z]{4,32}$/.test(value);
}

function reviewHistoryStorageKey(sessionName, repositoryKey) {
  return `review-states:${sessionName}:${repositoryKey}`;
}

function pullFromPath(pathname) {
  const match = pathname.match(/^\/([^/]+)\/([^/]+)\/pull\/(\d+)(\/(?:changes|files))?\/?$/);
  return match
    ? {
        owner: match[1],
        repository: match[2],
        pullNumber: Number(match[3]),
        view: match[4] ? 'files' : 'conversation',
      }
    : null;
}

function modernDiffPath(label) {
  return typeof label === 'string' && label.startsWith('Diff for: ')
    ? label.slice('Diff for: '.length)
    : null;
}

function modernDiffLine(anchor) {
  const match = typeof anchor === 'string' && anchor.match(/R(\d+)$/);
  return match ? Number(match[1]) : null;
}

function hasEquivalentFindingComment(finding, comments) {
  const message = finding.message.trim();
  return comments.some((comment) =>
    comment?.path === finding.path
    && (comment.line ?? comment.original_line) === finding.line
    && (comment.side ?? 'RIGHT') === 'RIGHT'
    && typeof comment.body === 'string'
    && comment.body.replace(/\r\n/g, '\n').replace(sessionAttribution, '').trim() === message,
  );
}

function conversationReminder(findingCount) {
  if (findingCount === 0) {
    return {
      title: 'Review complete',
      message: 'There are no draft PR review findings waiting for you.',
      action: null,
    };
  }
  const singular = findingCount === 1;
  return {
    title: 'Review findings ready',
    message: `I’ve drafted ${findingCount} PR review finding${singular ? '' : 's'} for you. Open Files changed to review ${singular ? 'it' : 'them'} inline, then approve or dismiss ${singular ? 'it' : 'each one'}.`,
    action: 'Open Files changed →',
  };
}

function isSupportedFile(filename) {
  return /\.[cm]?[jt]sx?$/i.test(filename);
}

function scanPatch(filename, patch) {
  const findings = [];
  let newLine = 0;
  let inHunk = false;

  for (const patchLine of patch.split('\n')) {
    const hunk = patchLine.match(/^@@ -\d+(?:,\d+)? \+(\d+)(?:,\d+)? @@/);
    if (hunk) {
      newLine = Number(hunk[1]);
      inHunk = true;
      continue;
    }
    if (!inHunk || patchLine.startsWith('\\')) continue;
    if (patchLine.startsWith('-')) continue;

    if (patchLine.startsWith('+')) {
      const code = patchLine.slice(1);
      // ponytail: declaration-only regex is enough for the demo rule; bundle an AST parser if the extension gains broader rules.
      const declaration = code.match(/^\s*(?:export\s+)?(?:declare\s+)?(?:const|let|var)\s+([A-Za-z_$][\w$]*)/);
      const name = declaration?.[1];
      if (name && /^[a-z][a-z0-9]*(?:_[a-z0-9]+)+$/.test(name)) {
        findings.push({
          path: filename,
          line: newLine,
          name,
          message: `Variable \`${name}\` uses snake_case.`,
        });
      }
    }
    newLine += 1;
  }

  return findings;
}

function reviewPullFiles(files) {
  const result = { findings: [], filesReviewed: 0, filesSkipped: 0 };
  for (const file of files) {
    if (!file || !isSupportedFile(file.filename) || typeof file.patch !== 'string') {
      result.filesSkipped += 1;
      continue;
    }
    result.filesReviewed += 1;
    result.findings.push(...scanPatch(file.filename, file.patch));
  }
  return result;
}

function requestNextAction(intent, pulls) {
  const words = new Set(intent.toLowerCase().match(/[a-z]+/g) ?? []);
  const mentionsPullRequests = ['pull', 'request', 'requests', 'pr', 'prs'].some((word) => words.has(word));

  if (words.has('review') && words.has('all') && mentionsPullRequests) return { kind: 'review_all' };

  const wantsAction = ['action', 'actions', 'attention'].some((word) => words.has(word));
  const wantsPending = ['pending', 'need', 'needs', 'needing', 'awaiting'].some((word) => words.has(word));
  if (mentionsPullRequests && wantsAction && wantsPending) return { kind: 'filter_needs_action' };

  const author = pulls.find((pull) => intent.toLowerCase().includes(pull.author.toLowerCase()))?.author;
  if (mentionsPullRequests && author && (words.has('author') || words.has('by') || words.has('created') || words.has('opened'))) {
    return { kind: 'filter_author', author };
  }

  if (mentionsPullRequests && words.has('show') && words.has('all')) return { kind: 'show_all' };
  return { kind: 'unknown' };
}

function reviewStateEntries(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return [];
  return Object.entries(value)
    .filter(([pullNumber, state]) =>
      /^\d+$/.test(pullNumber)
      && ['complete', 'failed'].includes(state?.status)
      && Number.isInteger(state.findingCount)
      && state.findingCount >= 0,
    )
    .map(([pullNumber, state]) => [Number(pullNumber), state]);
}

const reviewApi = {
  conversationReminder,
  hasEquivalentFindingComment,
  isReviewerSessionName,
  isSupportedFile,
  modernDiffLine,
  modernDiffPath,
  pullFromPath,
  requestNextAction,
  reviewHistoryStorageKey,
  reviewerSessionName,
  reviewPullFiles,
  reviewStateEntries,
  scanPatch,
};
if (typeof module === 'object' && module.exports) module.exports = reviewApi;
else self.CiviumReview = reviewApi;
