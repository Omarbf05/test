import { pgTable, serial, boolean, integer, text, numeric, timestamp } from "drizzle-orm/pg-core";

export const priceSettingsTable = pgTable("price_settings", {
  id: serial("id").primaryKey(),
  autoPricing: boolean("auto_pricing").notNull().default(false),
  source: text("source", { enum: ["floos", "coingecko", "binance", "manual"] }).notNull().default("manual"),
  floosApiUrl: text("floos_api_url").notNull().default(""),
  intervalSeconds: integer("interval_seconds").notNull().default(15),
  buyMarginPercent: numeric("buy_margin_percent", { precision: 8, scale: 4 }).notNull().default("2.0"),
  sellMarginPercent: numeric("sell_margin_percent", { precision: 8, scale: 4 }).notNull().default("0"),
  manualPrice: numeric("manual_price", { precision: 20, scale: 6 }).notNull().default("5.45"),
  usdtDepositAddress: text("usdt_deposit_address").notNull().default(""),
  dailyTradeLimitLyd: numeric("daily_trade_limit_lyd", { precision: 20, scale: 4 }).notNull().default("100000"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const priceTicksTable = pgTable("price_ticks", {
  id: serial("id").primaryKey(),
  apiPrice: numeric("api_price", { precision: 20, scale: 6 }).notNull(),
  buyPrice: numeric("buy_price", { precision: 20, scale: 6 }).notNull(),
  sellPrice: numeric("sell_price", { precision: 20, scale: 6 }).notNull(),
  source: text("source").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type PriceSettings = typeof priceSettingsTable.$inferSelect;
export type PriceTick = typeof priceTicksTable.$inferSelect;
