import { Router, type IRouter } from "express";
import { logger } from "../lib/logger";
import {
  buildDailyCloseReport,
  replyToChat,
  telegramAdminChatId,
  telegramWebhookSecret,
} from "../lib/telegram";

const router: IRouter = Router();

interface TelegramMessage {
  message_id: number;
  chat: { id: number | string; type?: string };
  from?: { id: number | string; username?: string };
  text?: string;
}
interface TelegramUpdate {
  update_id: number;
  message?: TelegramMessage;
  edited_message?: TelegramMessage;
}

function normalize(s: string): string {
  return s
    .trim()
    .toLowerCase()
    .replace(/[إأآا]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/[\u064B-\u065F\u0670]/g, ""); // diacritics
}

function parseCommand(raw: string): { cmd: "close" | "close_yesterday" | "help" | null } {
  const text = normalize(raw);
  // Slash commands (may include @botname suffix)
  const slash = text.match(/^\/([a-z_]+)(@\S+)?\b/);
  const slashCmd = slash?.[1];
  if (slashCmd === "close" || slashCmd === "daily") return { cmd: "close" };
  if (slashCmd === "yesterday") return { cmd: "close_yesterday" };
  if (slashCmd === "start" || slashCmd === "help") return { cmd: "help" };

  // Arabic phrases
  if (/(^|\s)(اغلاق\s*يومي|اغلاق\s*اليوم|الاغلاق\s*اليومي)(\s|$)/.test(text)) {
    return { cmd: "close" };
  }
  if (/(^|\s)(اغلاق\s*امس|اغلاق\s*الامس)(\s|$)/.test(text)) {
    return { cmd: "close_yesterday" };
  }
  return { cmd: null };
}

router.post("/telegram/webhook", async (req, res): Promise<void> => {
  // Validate secret_token header — Telegram echoes the secret we set via
  // setWebhook. This prevents anyone else from POSTing crafted updates to us.
  const expected = telegramWebhookSecret();
  const got = req.header("x-telegram-bot-api-secret-token") ?? "";
  if (!expected || got !== expected) {
    res.status(401).end();
    return;
  }

  const update = req.body as TelegramUpdate;
  const msg = update.message ?? update.edited_message;
  // Always 200 so Telegram doesn't retry on routing issues.
  res.status(200).end();

  if (!msg?.text) return;
  const adminChat = telegramAdminChatId();
  // Only honour commands from the configured admin chat.
  if (!adminChat || String(msg.chat.id) !== String(adminChat)) {
    logger.warn({ chatId: msg.chat.id }, "Telegram message from non-admin chat ignored");
    return;
  }

  const { cmd } = parseCommand(msg.text);
  try {
    if (cmd === "close") {
      const text = await buildDailyCloseReport(0);
      await replyToChat(msg.chat.id, text);
    } else if (cmd === "close_yesterday") {
      const text = await buildDailyCloseReport(-1);
      await replyToChat(msg.chat.id, text);
    } else if (cmd === "help") {
      await replyToChat(
        msg.chat.id,
        [
          "<b>الأوامر المتاحة</b>",
          "",
          "• /close أو <b>اغلاق يومي</b> — تقرير إغلاق اليوم",
          "• /yesterday أو <b>اغلاق امس</b> — تقرير إغلاق الأمس",
          "• /help — هذه الرسالة",
        ].join("\n"),
      );
    }
  } catch (err) {
    logger.error({ err }, "Telegram webhook handler failed");
  }
});

export default router;
