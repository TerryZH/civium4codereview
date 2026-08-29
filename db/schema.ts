import { index, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';

export const reviewProjects = sqliteTable(
  'review_projects',
  {
    id: text().primaryKey(),
    sessionId: text('session_id'),
    repositoryId: text('repository_id').notNull(),
    prId: text('pr_id').notNull(),
    pullNumber: integer('pull_number').notNull(),
    headSha: text('head_sha').notNull(),
    status: text().notNull(),
    findingCount: integer('finding_count').notNull().default(0),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (table) => [
    uniqueIndex('idx_reviews_session_repository_pull_head').on(
      table.sessionId,
      table.repositoryId,
      table.pullNumber,
      table.headSha,
    ),
    index('idx_reviews_session_pr_created').on(table.sessionId, table.prId, table.createdAt),
  ],
);

export const findings = sqliteTable(
  'findings',
  {
    id: text().primaryKey(),
    reviewId: text('review_id')
      .notNull()
      .references(() => reviewProjects.id, { onDelete: 'cascade' }),
    repositoryId: text('repository_id').notNull(),
    prId: text('pr_id').notNull(),
    pullNumber: integer('pull_number').notNull(),
    headSha: text('head_sha').notNull(),
    rule: text().notNull(),
    path: text().notNull(),
    line: integer().notNull(),
    side: text().notNull(),
    message: text().notNull(),
    status: text().notNull(),
    githubCommentId: text('github_comment_id'),
    githubCommentUrl: text('github_comment_url'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (table) => [
    index('idx_findings_review').on(table.reviewId),
    index('idx_findings_pr').on(table.prId),
  ],
);

export const rateLimits = sqliteTable('rate_limits', {
  key: text().primaryKey(),
  count: integer().notNull(),
  expiresAt: integer('expires_at').notNull(),
});
