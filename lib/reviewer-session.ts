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

export function reviewerSessionName(bytes: Uint8Array) {
  if (bytes.length < 4) throw new Error('Four random bytes are required.');
  return `${firstStarts[bytes[0] % firstStarts.length]}${firstEnds[bytes[1] % firstEnds.length]} ${secondStarts[bytes[2] % secondStarts.length]}${secondEnds[bytes[3] % secondEnds.length]}`;
}

export function isReviewerSessionName(value: unknown): value is string {
  return typeof value === 'string' && /^[A-Za-z]{4,32} [A-Za-z]{4,32}$/.test(value);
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
