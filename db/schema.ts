import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const savingsReminders = sqliteTable(
  "savings_reminders",
  {
    telegramUserId: text("telegram_user_id").primaryKey(),
    chatId: text("chat_id").notNull(),
    savedDays: text("saved_days").notNull().default("[]"),
    reminderEnabled: integer("reminder_enabled").notNull().default(1),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [index("idx_savings_reminders_enabled").on(table.reminderEnabled)],
);
