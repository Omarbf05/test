import { pgTable, serial, integer, text, numeric, timestamp, bigint } from "drizzle-orm/pg-core";

export const ordersTable = pgTable("orders", {
  id: serial("id").primaryKey(),
  orderCode: text("order_code").notNull().unique(),
  userId: integer("user_id").notNull(),
  type: text("type", { enum: ["buy", "sell"] }).notNull(),
  status: text("status", {
    enum: ["pending", "processing", "completed", "rejected"],
  })
    .notNull()
    .default("pending"),
  // Buy: amountLyd is what user pays in LYD; usdtAmount = lyd / rate
  // Sell: usdtAmount is what user gives; amountLyd = usdt * rate (what they receive)
  amountLyd: numeric("amount_lyd", { precision: 20, scale: 4 }).notNull().default("0"),
  amountUsdt: numeric("amount_usdt", { precision: 20, scale: 4 }).notNull().default("0"),
  rate: numeric("rate", { precision: 20, scale: 6 }).notNull().default("0"),
  paymentMethod: text("payment_method").notNull(),
  // For buy orders: receipt of payment (bank transfer)
  proofAttachmentId: integer("proof_attachment_id"),
  // For buy orders: screenshot of the user's own USDT (TRC20) wallet address —
  // i.e. the destination we should send USDT to. Lets ops double-check the
  // address the user typed against the screenshot to prevent typos / fraud.
  walletProofAttachmentId: integer("wallet_proof_attachment_id"),
  // For sell orders: screenshot of the user's USDT transfer (the TRC20
  // transaction they sent to our deposit address). Admin uses it together with
  // cryptoTxHash to confirm the on-chain transfer before releasing LYD.
  cryptoProofAttachmentId: integer("crypto_proof_attachment_id"),
  // For sell orders: where they want LYD sent
  bankName: text("bank_name"),
  bankAccountName: text("bank_account_name"),
  bankAccountNumber: text("bank_account_number"),
  bankIban: text("bank_iban"),
  bankPhone: text("bank_phone"),
  bankProofAttachmentId: integer("bank_proof_attachment_id"),
  // For buy orders: where they sent USDT to
  // For sell orders: where they want USDT from / TRC20 they're sending from
  cryptoTxHash: text("crypto_tx_hash"),
  notes: text("notes"),
  rejectionReason: text("rejection_reason"),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  processedByAdminId: integer("processed_by_admin_id"),
  processedAt: timestamp("processed_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const attachmentsTable = pgTable("attachments", {
  id: serial("id").primaryKey(),
  filename: text("filename").notNull(),
  mimeType: text("mime_type").notNull(),
  sizeBytes: bigint("size_bytes", { mode: "number" }).notNull(),
  data: text("data_b64").notNull(),
  uploadedByUserId: integer("uploaded_by_user_id"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const activityLogTable = pgTable("activity_log", {
  id: serial("id").primaryKey(),
  adminUserId: integer("admin_user_id").notNull(),
  action: text("action").notNull(),
  targetType: text("target_type").notNull(),
  targetId: integer("target_id"),
  details: text("details"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type Order = typeof ordersTable.$inferSelect;
export type Attachment = typeof attachmentsTable.$inferSelect;
export type ActivityLog = typeof activityLogTable.$inferSelect;
