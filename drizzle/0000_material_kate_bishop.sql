CREATE TABLE `findings` (
	`id` text PRIMARY KEY NOT NULL,
	`review_id` text NOT NULL,
	`repository_id` text NOT NULL,
	`pr_id` text NOT NULL,
	`pull_number` integer NOT NULL,
	`head_sha` text NOT NULL,
	`rule` text NOT NULL,
	`path` text NOT NULL,
	`line` integer NOT NULL,
	`side` text NOT NULL,
	`message` text NOT NULL,
	`status` text NOT NULL,
	`github_comment_id` text,
	`github_comment_url` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`review_id`) REFERENCES `review_projects`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `idx_findings_review` ON `findings` (`review_id`);--> statement-breakpoint
CREATE INDEX `idx_findings_pr` ON `findings` (`pr_id`);--> statement-breakpoint
CREATE TABLE `review_projects` (
	`id` text PRIMARY KEY NOT NULL,
	`repository_id` text NOT NULL,
	`pr_id` text NOT NULL,
	`pull_number` integer NOT NULL,
	`head_sha` text NOT NULL,
	`status` text NOT NULL,
	`finding_count` integer DEFAULT 0 NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `idx_reviews_repository_pull_head` ON `review_projects` (`repository_id`,`pull_number`,`head_sha`);--> statement-breakpoint
CREATE INDEX `idx_reviews_pr_created` ON `review_projects` (`pr_id`,`created_at`);