import { db, attachmentsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
const [a] = await db.select().from(attachmentsTable).where(eq(attachmentsTable.id, 6));
if (!a) { console.log("no attachment"); process.exit(0); }
const buf = Buffer.from(a.data, "base64");
const blob = new Blob([buf], { type: a.mimeType });
const fd = new FormData();
fd.set("chat_id", process.env["TELEGRAM_ADMIN_CHAT_ID"]!);
fd.set("caption", "📄 <b>اختبار: مثال إيصال حقيقي</b>\nسيُرسَل تلقائياً مع كل طلب جديد فيه مرفقات.");
fd.set("parse_mode", "HTML");
fd.set("photo", blob, a.filename);
const r = await fetch(`https://api.telegram.org/bot${process.env["TELEGRAM_BOT_TOKEN"]}/sendPhoto`, { method: "POST", body: fd });
const j = await r.json() as { ok: boolean };
console.log(j.ok ? "OK ✅ photo sent" : "FAIL " + JSON.stringify(j).slice(0,300));
process.exit(0);
