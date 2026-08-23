CREATE TABLE `savings_reminders` (
	`telegram_user_id` text PRIMARY KEY NOT NULL,
	`chat_id` text NOT NULL,
	`saved_days` text DEFAULT '[]' NOT NULL,
	`reminder_enabled` integer DEFAULT 1 NOT NULL,
	`updated_at` text NOT NULL
);
