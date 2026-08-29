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

export const fixturePulls: FixturePull[] = [
  {
    number: 103,
    headSha: '6c6ce83e784ccf9b12929cb6b231d69531fb9abe',
    title: 'Tighten session validation',
    author: 'maya-chen',
    summary: 'Keep the current user lookup readable while validating active sessions.',
    file: 'src/auth/session.ts',
    additions: 4,
    deletions: 1,
    code: [
      { line: 18, text: 'export function getSessionUser(session: Session) {', kind: 'context' },
      { line: 19, text: '  const userId = session.user.id;', kind: 'add' },
      { line: 20, text: '  return users.find((user) => user.id === userId);', kind: 'add' },
      { line: 21, text: '}', kind: 'context' },
    ],
  },
  {
    number: 102,
    headSha: '0c97bc7ac454a921950e4df751a421a8dba7b849',
    title: 'Update auth handling',
    author: 'sam-rivera',
    summary: 'Pass the authenticated account into the request context.',
    file: 'src/auth/context.ts',
    additions: 5,
    deletions: 2,
    code: [
      { line: 34, text: 'export function buildContext(request: Request) {', kind: 'context' },
      { line: 35, text: '  const token = readToken(request);', kind: 'add' },
      { line: 36, text: '  const user_id = getUser(token);', kind: 'add' },
      { line: 37, text: '  return { token, user_id };', kind: 'add' },
      { line: 38, text: '}', kind: 'context' },
    ],
  },
  {
    number: 101,
    headSha: 'd561d43c8ee9597eaa47954588b070351c651f6a',
    title: 'Add retry helper',
    author: 'alex-kim',
    summary: 'Retry account requests before surfacing a network failure.',
    file: 'src/network/retry.ts',
    additions: 8,
    deletions: 0,
    code: [
      { line: 7, text: 'export async function retryAccount() {', kind: 'context' },
      { line: 8, text: '  const retry_count = 3;', kind: 'add' },
      { line: 9, text: '  const account_id = getAccount();', kind: 'add' },
      { line: 10, text: '  return requestAccount(account_id, retry_count);', kind: 'add' },
      { line: 11, text: '}', kind: 'context' },
    ],
  },
];

export const getPull = (number: number) =>
  fixturePulls.find((pull) => pull.number === number);

export const getPullById = (id: string) =>
  fixturePulls.find((pull) => id === `pr_${pull.number}`);
