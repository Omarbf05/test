import { pgTable, serial, text, boolean, integer, timestamp } from "drizzle-orm/pg-core";

export const paymentMethodsTable = pgTable("payment_methods", {
  id: serial("id").primaryKey(),
  // Stable slug stored on every order (e.g. "jumhouriya_bank", "binance_pay")
  code: text("code").notNull().unique(),
  label: text("label").notNull(),
  // Which order types this method is available for
  kind: text("kind", { enum: ["buy", "sell", "both"] }).notNull().default("both"),
  // priceMode = "bank_transfer" → BUY orders use absolute LYD markup
  // priceMode = "regular"       → BUY orders use the % margin
  priceMode: text("price_mode", { enum: ["bank_transfer", "regular"] }).notNull().default("regular"),
  // Account / wallet details displayed to the user when they pick this method
  accountName: text("account_name").notNull().default(""),
  accountNumber: text("account_number").notNull().default(""),
  iban: text("iban").notNull().default(""),
  phone: text("phone").notNull().default(""),
  address: text("address").notNull().default(""),
  instructions: text("instructions").notNull().default(""),
  isActive: boolean("is_active").notNull().default(true),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export type PaymentMethod = typeof paymentMethodsTable.$inferSelect;
