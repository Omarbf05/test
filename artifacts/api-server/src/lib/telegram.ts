import { db, attachmentsTable, ordersTable } from "@workspace/db";
import { and, eq, gte, lt } from "drizzle-orm";
import { createHash } from "node:crypto";
import { logger } from "./logger";

const TOKEN = process.env["TELEGRAM_BOT_TOKEN"] ?? "";
const ADMIN_CHAT_ID = process.env["TELEGRAM_ADMIN_CHAT_ID"] ?? "";

export function telegramWebhookSecret(): string {
  if (!TOKEN) return "";
  return createHash("sha256").update(TOKEN).digest("hex");
}

export function telegramAdminChatId(): string {
  return ADMIN_CHAT_ID;
}

function publicBase(): string {
  const domains = process.env["REPLIT_DOMAINS"]?.split(",") ?? [];
  const primary = domains[0]?.trim();
  if (primary) return `https://${primary}`;
  const dev = process.env["REPLIT_DEV_DOMAIN"];
  if (dev) return `https://${dev}`;
  return "";
}

function esc(s: unknown): string {
  return String(s ?? "—")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function fmtNumber(n: unknown): string {
  const v = typeof n === "number" ? n : Number(n);
  if (!Number.isFinite(v)) return String(n ?? "—");
  return v.toLocaleString("en-US", { maximumFractionDigits: 4 });
}

async function tg(method: string, payload: Record<string, unknown>): Promise<boolean> {
  if (!TOKEN) return false;
  try {
    const r = await fetch(`https://api.telegram.org/bot${TOKEN}/${method}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!r.ok) {
      const body = await r.text().catch(() => "");
      logger.warn({ method, status: r.status, body: body.slice(0, 400) }, "Telegram call failed");
      return false;
    }
    return true;
  } catch (err) {
    logger.warn({ err, method }, "Telegram call threw");
    return false;
  }
}

async function sendMessage(chatId: string, html: string): Promise<boolean> {
  if (!chatId) return false;
  return tg("sendMessage", {
    chat_id: chatId,
    text: html,
    parse_mode: "HTML",
    disable_web_page_preview: true,
  });
}

/**
 * Loads an attachment row, decodes its base64 payload into a Buffer and ships
 * it directly to Telegram via multipart/form-data. We send the bytes inline
 * (rather than passing a URL) because /api/uploads/:id is auth-gated — there's
 * no public URL Telegram could fetch, and we don't want to expose one.
 */
async function sendAttachment(
  chatId: string,
  attachmentId: number | null | undefined,
  caption: string,
): Promise<void> {
  if (!chatId || !TOKEN || !attachmentId) return;
  try {
    const [a] = await db
      .select()
      .from(attachmentsTable)
      .where(eq(attachmentsTable.id, attachmentId));
    if (!a) return;
    const buf = Buffer.from(a.data, "base64");
    const blob = new Blob([new Uint8Array(buf)], { type: a.mimeType || "application/octet-stream" });
    const isImage = (a.mimeType ?? "").startsWith("image/");
    const fd = new FormData();
    fd.set("chat_id", chatId);
    fd.set("caption", caption);
    fd.set("parse_mode", "HTML");
    if (isImage) {
      fd.set("photo", blob, a.filename || "image.jpg");
    } else {
      fd.set("document", blob, a.filename || "file.bin");
    }
    const method = isImage ? "sendPhoto" : "sendDocument";
    const r = await fetch(`https://api.telegram.org/bot${TOKEN}/${method}`, {
      method: "POST",
      body: fd,
    });
    if (!r.ok) {
      const body = await r.text().catch(() => "");
      logger.warn(
        { method, status: r.status, body: body.slice(0, 400), attachmentId },
        "Telegram attachment send failed",
      );
    }
  } catch (err) {
    logger.warn({ err, attachmentId }, "sendAttachment threw");
  }
}

type OrderLike = {
  id: number;
  orderCode: string;
  type: "buy" | "sell" | string;
  status: string;
  amountLyd: string | number;
  amountUsdt: string | number;
  rate: string | number;
  paymentMethod?: string | null;
  rejectionReason?: string | null;
  // Sell-side bank fields
  bankName?: string | null;
  bankAccountName?: string | null;
  bankAccountNumber?: string | null;
  bankIban?: string | null;
  bankPhone?: string | null;
  // Crypto fields
  cryptoTxHash?: string | null;
  notes?: string | null;
  // Attachment ids
  proofAttachmentId?: number | null;
  walletProofAttachmentId?: number | null;
  cryptoProofAttachmentId?: number | null;
  bankProofAttachmentId?: number | null;
  createdAt?: Date | string | null;
};

type UserLike = {
  id: number;
  name: string;
  phone: string;
  email?: string | null;
};

const TYPE_AR: Record<string, string> = {
  buy: "شراء USDT",
  sell: "بيع USDT",
};

const STATUS_AR: Record<string, string> = {
  pending: "قيد الانتظار",
  processing: "قيد المعالجة",
  completed: "مكتمل",
  rejected: "مرفوض",
};

const STATUS_EMOJI: Record<string, string> = {
  pending: "🟡",
  processing: "🔵",
  completed: "✅",
  rejected: "❌",
};

function fmtDate(d: Date | string | null | undefined): string {
  if (!d) return "—";
  const date = d instanceof Date ? d : new Date(d);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("ar-LY", {
    timeZone: "Africa/Tripoli",
    dateStyle: "short",
    timeStyle: "short",
  });
}

function buildOrderSummary(order: OrderLike, user: UserLike, link: string): string {
  const typeAr = TYPE_AR[order.type] ?? order.type;
  const isBuy = order.type === "buy";
  const lines: string[] = [
    `🆕 <b>طلب جديد — ${esc(typeAr)}</b>`,
    "",
    `🔖 <b>الكود:</b> <code>${esc(order.orderCode)}</code>`,
    `🕒 <b>الوقت:</b> ${esc(fmtDate(order.createdAt))}`,
    "",
    `👤 <b>المستخدم</b>`,
    `   • الاسم: ${esc(user.name)}`,
    `   • الهاتف: <code>${esc(user.phone)}</code>`,
    user.email ? `   • البريد: ${esc(user.email)}` : "",
    "",
    `💱 <b>تفاصيل المعاملة</b>`,
    `   • المبلغ: <b>${esc(fmtNumber(order.amountLyd))}</b> د.ل`,
    `   • الكمية: <b>${esc(fmtNumber(order.amountUsdt))}</b> USDT`,
    `   • السعر: ${esc(fmtNumber(order.rate))}`,
    order.paymentMethod ? `   • وسيلة الدفع: ${esc(order.paymentMethod)}` : "",
  ];

  if (!isBuy) {
    lines.push(
      "",
      `🏦 <b>بيانات الحساب البنكي للإيداع</b>`,
      `   • البنك: ${esc(order.bankName)}`,
      `   • اسم الحساب: ${esc(order.bankAccountName)}`,
      `   • رقم الحساب: <code>${esc(order.bankAccountNumber)}</code>`,
      order.bankIban ? `   • IBAN: <code>${esc(order.bankIban)}</code>` : "",
      order.bankPhone ? `   • هاتف: <code>${esc(order.bankPhone)}</code>` : "",
    );
    if (order.cryptoTxHash) {
      lines.push("", `⛓️ <b>TX Hash:</b> <code>${esc(order.cryptoTxHash)}</code>`);
    }
  }

  if (order.notes) {
    lines.push("", `📝 <b>ملاحظات العميل:</b> ${esc(order.notes)}`);
  }

  // List of attachments included in subsequent messages
  const att: string[] = [];
  if (order.proofAttachmentId) att.push("إيصال الحوالة البنكية");
  if (order.walletProofAttachmentId) att.push("صورة عنوان المحفظة (TRC20)");
  if (order.cryptoProofAttachmentId) att.push("صورة تحويل USDT");
  if (order.bankProofAttachmentId) att.push("إيصال إيداع بنكي");
  if (att.length) {
    lines.push("", `📎 <b>المرفقات (تصلك بعد قليل):</b>`, ...att.map((a) => `   • ${a}`));
  } else {
    lines.push("", `📎 <i>لا توجد مرفقات</i>`);
  }

  if (link) lines.push("", `🔗 <a href="${esc(link)}">فتح الطلب في لوحة الإدارة</a>`);

  return lines.filter((l) => l !== "").join("\n").replace(/\n{2,}/g, "\n\n");
}

export async function notifyAdminOrderCreated(
  order: OrderLike,
  user: UserLike,
): Promise<void> {
  if (!ADMIN_CHAT_ID || !TOKEN) return;
  const base = publicBase();
  const link = base ? `${base}/admin/orders/${order.id}` : "";
  const summary = buildOrderSummary(order, user, link);
  await sendMessage(ADMIN_CHAT_ID, summary);

  // Then ship each attached image so the admin can review without
  // opening the dashboard. Sequential to preserve order in the chat.
  const attachments: Array<{ id: number | null | undefined; caption: string }> = [
    { id: order.proofAttachmentId, caption: `📄 إيصال الحوالة البنكية — <code>${esc(order.orderCode)}</code>` },
    { id: order.walletProofAttachmentId, caption: `💼 عنوان المحفظة (TRC20) — <code>${esc(order.orderCode)}</code>` },
    { id: order.cryptoProofAttachmentId, caption: `🪙 صورة تحويل USDT — <code>${esc(order.orderCode)}</code>` },
    { id: order.bankProofAttachmentId, caption: `🏦 إيصال إيداع بنكي — <code>${esc(order.orderCode)}</code>` },
  ];
  for (const a of attachments) {
    if (a.id) await sendAttachment(ADMIN_CHAT_ID, a.id, a.caption);
  }
}

// ---------------- Daily close ----------------

/**
 * Returns the [start, end) UTC instants for "today" (or `offsetDays` ago) in
 * Africa/Tripoli (UTC+2, no DST since 2013).
 */
function tripoliDayWindow(offsetDays = 0): { start: Date; end: Date; label: string } {
  // Africa/Tripoli is UTC+2 fixed. Compute the Tripoli wall-clock date for "now",
  // shift by offsetDays, then convert midnight Tripoli back to a UTC instant.
  const TZ_OFFSET_MIN = 120;
  const nowMs = Date.now() + offsetDays * 24 * 60 * 60 * 1000;
  const tripoliNow = new Date(nowMs + TZ_OFFSET_MIN * 60 * 1000);
  const y = tripoliNow.getUTCFullYear();
  const m = tripoliNow.getUTCMonth();
  const d = tripoliNow.getUTCDate();
  // Midnight Tripoli expressed as a UTC instant = Y-M-D 00:00 minus 2 hours.
  const start = new Date(Date.UTC(y, m, d, 0, 0, 0) - TZ_OFFSET_MIN * 60 * 1000);
  const end = new Date(start.getTime() + 24 * 60 * 60 * 1000);
  const label = `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  return { start, end, label };
}

export async function buildDailyCloseReport(offsetDays = 0): Promise<string> {
  const { start, end, label } = tripoliDayWindow(offsetDays);
  const rows = await db
    .select()
    .from(ordersTable)
    .where(and(gte(ordersTable.createdAt, start), lt(ordersTable.createdAt, end)));

  const buys = rows.filter((r) => r.type === "buy");
  const sells = rows.filter((r) => r.type === "sell");
  const completedBuys = buys.filter((r) => r.status === "completed");
  const completedSells = sells.filter((r) => r.status === "completed");
  const rejected = rows.filter((r) => r.status === "rejected");
  const pending = rows.filter((r) => r.status === "pending" || r.status === "processing");

  const sum = (xs: typeof rows, key: "amountLyd" | "amountUsdt"): number =>
    xs.reduce((s, r) => s + Number(r[key]), 0);

  const lydIn = sum(completedBuys, "amountLyd");
  const usdtOut = sum(completedBuys, "amountUsdt");
  const lydOut = sum(completedSells, "amountLyd");
  const usdtIn = sum(completedSells, "amountUsdt");

  const dayLabel = offsetDays === 0 ? "اليوم" : offsetDays === -1 ? "أمس" : `قبل ${Math.abs(offsetDays)} أيام`;

  const lines: string[] = [
    `📊 <b>الإغلاق اليومي — ${esc(dayLabel)}</b>`,
    `🗓️ ${esc(label)} (Africa/Tripoli)`,
    "",
    `📥 <b>الدخول (شراء USDT من العملاء)</b>`,
    `   • عدد الطلبات: <b>${buys.length}</b>`,
    `   • مكتملة: <b>${completedBuys.length}</b>`,
    `   • إجمالي LYD داخل: <b>${esc(fmtNumber(lydIn))}</b> د.ل`,
    `   • إجمالي USDT خارج: <b>${esc(fmtNumber(usdtOut))}</b> USDT`,
    "",
    `📤 <b>الخروج (بيع USDT للعملاء)</b>`,
    `   • عدد الطلبات: <b>${sells.length}</b>`,
    `   • مكتملة: <b>${completedSells.length}</b>`,
    `   • إجمالي LYD خارج: <b>${esc(fmtNumber(lydOut))}</b> د.ل`,
    `   • إجمالي USDT داخل: <b>${esc(fmtNumber(usdtIn))}</b> USDT`,
    "",
    `📈 <b>الصافي</b>`,
    `   • صافي LYD: <b>${esc(fmtNumber(lydIn - lydOut))}</b> د.ل`,
    `   • صافي USDT: <b>${esc(fmtNumber(usdtIn - usdtOut))}</b> USDT`,
    "",
    `🔎 <b>الحالة</b>`,
    `   • قيد الانتظار/المعالجة: <b>${pending.length}</b>`,
    `   • مرفوضة: <b>${rejected.length}</b>`,
    `   • إجمالي الطلبات اليوم: <b>${rows.length}</b>`,
  ];

  return lines.join("\n");
}

export async function sendDailyClose(offsetDays = 0): Promise<void> {
  if (!ADMIN_CHAT_ID || !TOKEN) return;
  const text = await buildDailyCloseReport(offsetDays);
  await sendMessage(ADMIN_CHAT_ID, text);
}

// ---------------- Webhook setup ----------------

export async function registerTelegramWebhook(publicBaseUrl: string): Promise<boolean> {
  if (!TOKEN || !publicBaseUrl) return false;
  const url = `${publicBaseUrl.replace(/\/$/, "")}/api/telegram/webhook`;
  const secret = telegramWebhookSecret();
  const ok = await tg("setWebhook", {
    url,
    secret_token: secret,
    allowed_updates: ["message"],
    drop_pending_updates: false,
  });
  if (ok) logger.info({ url }, "Telegram webhook registered");
  return ok;
}

export async function replyToChat(chatId: string | number, html: string): Promise<void> {
  await sendMessage(String(chatId), html);
}

export async function notifyAdminOrderStatusChanged(
  order: OrderLike,
  user: UserLike,
  previousStatus: string,
): Promise<void> {
  if (!ADMIN_CHAT_ID || !TOKEN) return;
  const base = publicBase();
  const link = base ? `${base}/admin/orders/${order.id}` : "";
  const emoji = STATUS_EMOJI[order.status] ?? "🔔";
  const fromAr = STATUS_AR[previousStatus] ?? previousStatus;
  const toAr = STATUS_AR[order.status] ?? order.status;
  const typeAr = TYPE_AR[order.type] ?? order.type;
  const lines = [
    `${emoji} <b>تحديث حالة طلب — ${esc(typeAr)}</b>`,
    "",
    `🔖 <b>الكود:</b> <code>${esc(order.orderCode)}</code>`,
    `👤 <b>المستخدم:</b> ${esc(user.name)} (<code>${esc(user.phone)}</code>)`,
    `🔄 <b>الحالة:</b> ${esc(fromAr)} ← <b>${esc(toAr)}</b>`,
    `💰 <b>المبلغ:</b> ${esc(fmtNumber(order.amountLyd))} د.ل / ${esc(fmtNumber(order.amountUsdt))} USDT`,
    order.status === "rejected" && order.rejectionReason
      ? `📝 <b>سبب الرفض:</b> ${esc(order.rejectionReason)}`
      : "",
    "",
    link ? `🔗 <a href="${esc(link)}">فتح في لوحة الإدارة</a>` : "",
  ].filter(Boolean);
  await sendMessage(ADMIN_CHAT_ID, lines.join("\n"));
}
