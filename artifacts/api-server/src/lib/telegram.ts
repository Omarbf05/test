import { logger } from "./logger";

const TOKEN = process.env["TELEGRAM_BOT_TOKEN"] ?? "";
const ADMIN_CHAT_ID = process.env["TELEGRAM_ADMIN_CHAT_ID"] ?? "";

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

async function sendMessage(chatId: string, html: string): Promise<boolean> {
  if (!TOKEN) {
    logger.warn("TELEGRAM_BOT_TOKEN not set; skipping Telegram notification");
    return false;
  }
  if (!chatId) return false;
  try {
    const r = await fetch(`https://api.telegram.org/bot${TOKEN}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        text: html,
        parse_mode: "HTML",
        disable_web_page_preview: true,
      }),
    });
    if (!r.ok) {
      const body = await r.text().catch(() => "");
      logger.warn({ status: r.status, body: body.slice(0, 400) }, "Telegram sendMessage failed");
      return false;
    }
    return true;
  } catch (err) {
    logger.warn({ err }, "Telegram sendMessage threw");
    return false;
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

export async function notifyAdminOrderCreated(
  order: OrderLike,
  user: UserLike,
): Promise<void> {
  if (!ADMIN_CHAT_ID) return;
  const base = publicBase();
  const link = base ? `${base}/admin/orders/${order.id}` : "";
  const typeAr = TYPE_AR[order.type] ?? order.type;
  const lines = [
    `🆕 <b>طلب جديد — ${esc(typeAr)}</b>`,
    "",
    `🔖 <b>الكود:</b> <code>${esc(order.orderCode)}</code>`,
    `👤 <b>المستخدم:</b> ${esc(user.name)} (${esc(user.phone)})`,
    `💰 <b>المبلغ:</b> ${esc(fmtNumber(order.amountLyd))} د.ل`,
    `💵 <b>الكمية:</b> ${esc(fmtNumber(order.amountUsdt))} USDT`,
    `📊 <b>السعر:</b> ${esc(fmtNumber(order.rate))}`,
    order.paymentMethod ? `🏦 <b>وسيلة الدفع:</b> ${esc(order.paymentMethod)}` : "",
    "",
    link ? `🔗 <a href="${esc(link)}">فتح في لوحة الإدارة</a>` : "",
  ].filter(Boolean);
  await sendMessage(ADMIN_CHAT_ID, lines.join("\n"));
}

export async function notifyAdminOrderStatusChanged(
  order: OrderLike,
  user: UserLike,
  previousStatus: string,
): Promise<void> {
  if (!ADMIN_CHAT_ID) return;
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
    `👤 <b>المستخدم:</b> ${esc(user.name)} (${esc(user.phone)})`,
    `🔄 <b>الحالة:</b> ${esc(fromAr)} ← ${esc(toAr)}`,
    `💰 <b>المبلغ:</b> ${esc(fmtNumber(order.amountLyd))} د.ل / ${esc(fmtNumber(order.amountUsdt))} USDT`,
    order.status === "rejected" && order.rejectionReason
      ? `📝 <b>سبب الرفض:</b> ${esc(order.rejectionReason)}`
      : "",
    "",
    link ? `🔗 <a href="${esc(link)}">فتح في لوحة الإدارة</a>` : "",
  ].filter(Boolean);
  await sendMessage(ADMIN_CHAT_ID, lines.join("\n"));
}
