DROP INDEX `idx_reviews_repository_pull_head`;--> statement-breakpoint
DROP INDEX `idx_reviews_pr_created`;--> statement-breakpoint
ALTER TABLE `review_projects` ADD `session_id` text;--> statement-breakpoint
CREATE UNIQUE INDEX `idx_reviews_session_repository_pull_head` ON `review_projects` (`session_id`,`repository_id`,`pull_number`,`head_sha`);--> statement-breakpoint
CREATE INDEX `idx_reviews_session_pr_created` ON `review_projects` (`session_id`,`pr_id`,`created_at`);