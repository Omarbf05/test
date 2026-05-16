import { pgTable, serial, boolean, integer, text, numeric, timestamp } from "drizzle-orm/pg-core";

export const priceSettingsTable = pgTable("price_settings", {
  id: serial("id").primaryKey(),
  autoPricing: boolean("auto_pricing").notNull().default(false),
  source: text("source", { enum: ["floos", "fulus", "coingecko", "binance", "manual"] }).notNull().default("manual"),
  floosApiUrl: text("floos_api_url").notNull().default(""),
  fulusApiUrl: text("fulus_api_url").notNull().default(""),
  intervalSeconds: integer("interval_seconds").notNull().default(15),
  buyMarginPercent: numeric("buy_margin_percent", { precision: 8, scale: 4 }).notNull().default("2.0"),
  sellMarginPercent: numeric("sell_margin_percent", { precision: 8, scale: 4 }).notNull().default("0"),
  // Absolute LYD-per-USDT markup added to the sell (raw) price ONLY for BUY
  // orders paid via bank_transfer. Other payment methods use buyMarginPercent.
  bankTransferBuyMarkup: numeric("bank_transfer_buy_markup", { precision: 10, scale: 4 }).notNull().default("0.35"),
  manualPrice: numeric("manual_price", { precision: 20, scale: 6 }).notNull().default("5.45"),
  usdtDepositAddress: text("usdt_deposit_address").notNull().default(""),
  // Toggle order intake
  buyEnabled: boolean("buy_enabled").notNull().default(true),
  sellEnabled: boolean("sell_enabled").notNull().default(true),
  // Comma-separated allowed payment methods, e.g. "bank_transfer,binance,cash"
  paymentMethodsBuy: text("payment_methods_buy").notNull().default("bank_transfer,binance,cash"),
  paymentMethodsSell: text("payment_methods_sell").notNull().default("bank_transfer,local_transfer"),
  minOrderLyd: numeric("min_order_lyd", { precision: 20, scale: 4 }).notNull().default("100"),
  maxOrderLyd: numeric("max_order_lyd", { precision: 20, scale: 4 }).notNull().default("100000"),
  // Receiving instructions shown to buyers (where they should pay LYD)
  bankInstructions: text("bank_instructions").notNull().default(""),
  // Customer-support contact channels surfaced on the public /support page and
  // exposed through /market/public-settings. All optional — empty string means
  // "hide this channel from the support page".
  supportPhone: text("support_phone").notNull().default(""),
  supportWhatsapp: text("support_whatsapp").notNull().default(""),
  supportEmail: text("support_email").notNull().default(""),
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
