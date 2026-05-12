import { pgTable, serial, text, timestamp, numeric } from "drizzle-orm/pg-core";

export const usersTable = pgTable("users", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  phone: text("phone").notNull().unique(),
  passwordHash: text("password_hash").notNull().default(""),
  status: text("status", { enum: ["active", "frozen"] }).notNull().default("active"),
  role: text("role", { enum: ["user", "admin"] }).notNull().default("user"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const walletsTable = pgTable("wallets", {
  userId: serial("user_id").primaryKey(),
  lydBalance: numeric("lyd_balance", { precision: 20, scale: 4 }).notNull().default("0"),
  usdtBalance: numeric("usdt_balance", { precision: 20, scale: 4 }).notNull().default("0"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export type User = typeof usersTable.$inferSelect;
export type Wallet = typeof walletsTable.$inferSelect;
