export type FixturePull = {
  number: number;
  headSha: string;
  title: string;
  author: string;
  summary: string;
  file: string;
  additions: number;
  deletions: number;
  code: { line: number; text: string; kind?: 'add' | 'context' }[];
};

export const fixtureRepository = {
  owner: 'TerryZH',
  repository: 'civium4codereview',
};

export const fixturePulls: FixturePull[] = [
  {
    number: 1,
    headSha: 'c27d816d1b35cf98fadaad392c7d7410a5571725',
    title: 'Tighten session validation',
    author: 'civium-systems-for-code-review[bot]',
    summary: 'Keep the current user lookup readable while validating active sessions.',
    file: 'fixture/session.ts',
    additions: 4,
    deletions: 0,
    code: [
      { line: 1, text: 'export function getSessionUser(session: { user: { id: string } }) {', kind: 'add' },
      { line: 2, text: '  const userId = session.user.id;', kind: 'add' },
      { line: 3, text: '  return userId;', kind: 'add' },
      { line: 4, text: '}', kind: 'add' },
    ],
  },
  {
    number: 2,
    headSha: 'd8a08d19c400e413d53d23951bc5a82dac66e6de',
    title: 'Update auth handling',
    author: 'civium-systems-for-code-review[bot]',
    summary: 'Pass the authenticated account into the request context.',
    file: 'fixture/context.ts',
    additions: 4,
    deletions: 0,
    code: [
      { line: 1, text: 'export function buildContext(user: { id: string }) {', kind: 'add' },
      { line: 2, text: '  const user_id = user.id;', kind: 'add' },
      { line: 3, text: '  return { user_id };', kind: 'add' },
      { line: 4, text: '}', kind: 'add' },
    ],
  },
  {
    number: 3,
    headSha: 'dd562e98c43cea9b9d3b27a690ee8fd37477d089',
    title: 'Add retry helper',
    author: 'civium-systems-for-code-review[bot]',
    summary: 'Retry account requests before surfacing a network failure.',
    file: 'fixture/retry.ts',
    additions: 5,
    deletions: 0,
    code: [
      { line: 1, text: 'export function retryAccount(account: { id: string }) {', kind: 'add' },
      { line: 2, text: '  const retry_count = 3;', kind: 'add' },
      { line: 3, text: '  const account_id = account.id;', kind: 'add' },
      { line: 4, text: '  return { retry_count, account_id };', kind: 'add' },
      { line: 5, text: '}', kind: 'add' },
    ],
  },
];

export const getPull = (number: number) =>
  fixturePulls.find((pull) => pull.number === number);

export const getPullById = (id: string) =>
  fixturePulls.find((pull) => id === `pr_${pull.number}`);
