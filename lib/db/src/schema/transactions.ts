import { pgTable, serial, integer, text, numeric, timestamp } from "drizzle-orm/pg-core";

export const transactionsTable = pgTable("transactions", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  type: text("type", { enum: ["buy", "sell", "deposit", "withdraw"] }).notNull(),
  status: text("status", { enum: ["pending", "completed", "rejected"] }).notNull().default("pending"),
  amountLyd: numeric("amount_lyd", { precision: 20, scale: 4 }).notNull().default("0"),
  amountUsdt: numeric("amount_usdt", { precision: 20, scale: 4 }).notNull().default("0"),
  rate: numeric("rate", { precision: 20, scale: 6 }).notNull().default("0"),
  marginLyd: numeric("margin_lyd", { precision: 20, scale: 4 }).notNull().default("0"),
  method: text("method"),
  reference: text("reference"),
  destination: text("destination"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type Transaction = typeof transactionsTable.$inferSelect;
