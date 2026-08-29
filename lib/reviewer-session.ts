const firstStarts = [
  'Amber', 'Azure', 'Cedar', 'Coral', 'Ember', 'Golden', 'Indigo', 'Ivory',
  'Jade', 'Lunar', 'Maple', 'Misty', 'Nova', 'Olive', 'Silver', 'Solar',
] as const;

const firstEnds = [
  'bright', 'brave', 'calm', 'clever', 'crisp', 'gentle', 'keen', 'kind',
  'light', 'lucky', 'merry', 'nimble', 'quiet', 'rapid', 'steady', 'swift',
] as const;

const secondStarts = [
  'Badger', 'Falcon', 'Fox', 'Heron', 'Lynx', 'Otter', 'Owl', 'Panda',
  'Raven', 'Robin', 'Tiger', 'Whale', 'Wolf', 'Wren', 'Yak', 'Zebra',
] as const;

const secondEnds = [
  'bay', 'brook', 'crest', 'field', 'glen', 'grove', 'harbor', 'hill',
  'lake', 'marsh', 'peak', 'pine', 'ridge', 'shore', 'vale', 'wood',
] as const;

export const reviewerSessionStorageKey = 'civium-reviewer-session';
export const reviewerSessionIdStorageKey = 'civium-reviewer-session-id';
export const reviewerSessionIdHeader = 'x-civium-reviewer-session';

export function reviewerSessionName(bytes: Uint8Array) {
  if (bytes.length < 4) throw new Error('Four random bytes are required.');
  return `${firstStarts[bytes[0] % firstStarts.length]}${firstEnds[bytes[1] % firstEnds.length]} ${secondStarts[bytes[2] % secondStarts.length]}${secondEnds[bytes[3] % secondEnds.length]}`;
}

export function isReviewerSessionName(value: unknown): value is string {
  return typeof value === 'string' && /^[A-Za-z]{4,32} [A-Za-z]{4,32}$/.test(value);
}

export function isReviewerSessionId(value: unknown): value is string {
  return typeof value === 'string'
    && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

export function reviewerSessionIdFromRequest(request: Request) {
  const sessionId = request.headers.get(reviewerSessionIdHeader);
  return isReviewerSessionId(sessionId) ? sessionId : null;
}

export function getReviewerSessionName() {
  const existing = localStorage.getItem(reviewerSessionStorageKey)
    ?? sessionStorage.getItem(reviewerSessionStorageKey);
  if (isReviewerSessionName(existing)) {
    localStorage.setItem(reviewerSessionStorageKey, existing);
    return existing;
  }

  const name = reviewerSessionName(crypto.getRandomValues(new Uint8Array(4)));
  localStorage.setItem(reviewerSessionStorageKey, name);
  return name;
}

export function getReviewerSessionId() {
  const existing = localStorage.getItem(reviewerSessionIdStorageKey)
    ?? sessionStorage.getItem(reviewerSessionIdStorageKey);
  if (isReviewerSessionId(existing)) {
    localStorage.setItem(reviewerSessionIdStorageKey, existing);
    return existing;
  }

  const sessionId = crypto.randomUUID();
  localStorage.setItem(reviewerSessionIdStorageKey, sessionId);
  return sessionId;
}

export function reviewerSessionHeaders() {
  return { [reviewerSessionIdHeader]: getReviewerSessionId() };
}
