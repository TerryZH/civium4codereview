export type InlineComment = {
  body: string;
  path: string;
  line: number;
  side: 'LEFT' | 'RIGHT';
};

export type ExistingInlineComment = {
  body: string;
  path: string;
  line: number | null;
  original_line: number | null;
  side: 'LEFT' | 'RIGHT' | null;
};

const sessionAttribution = /\n\n_Civium reviewer session: \*\*[^\n*]+\*\*_\s*$/;

export function githubCommentBody(message: string, sessionName: string) {
  return `${message}\n\n_Civium reviewer session: **${sessionName}**_`;
}

function substantiveBody(body: string) {
  return body.replace(/\r\n/g, '\n').replace(sessionAttribution, '').trim();
}

export function hasEquivalentInlineComment(
  candidate: InlineComment,
  existingComments: ExistingInlineComment[],
) {
  return Boolean(findEquivalentInlineComment(candidate, existingComments));
}

export function findEquivalentInlineComment<T extends ExistingInlineComment>(
  candidate: InlineComment,
  existingComments: T[],
) {
  const body = substantiveBody(candidate.body);
  return existingComments.find((comment) =>
    comment.path === candidate.path
    && (comment.line ?? comment.original_line) === candidate.line
    && (comment.side ?? candidate.side) === candidate.side
    && substantiveBody(comment.body) === body,
  );
}
