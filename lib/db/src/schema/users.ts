import { pgTable, serial, text, timestamp } from "drizzle-orm/pg-core";

export const usersTable = pgTable("users", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  phone: text("phone").notNull().unique(),
  // Optional contact email — used by end-users for password recovery and
  // future transactional notifications. Nullable + unique so legacy rows
  // (created before this column existed) keep working.
  email: text("email").unique(),
  passwordHash: text("password_hash").notNull().default(""),
  status: text("status", { enum: ["active", "frozen"] }).notNull().default("active"),
  role: text("role", { enum: ["user", "admin"] }).notNull().default("user"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type User = typeof usersTable.$inferSelect;
