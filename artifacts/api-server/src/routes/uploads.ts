import { Router, type IRouter } from "express";
import { db, attachmentsTable, ordersTable } from "@workspace/db";
import { and, eq, or } from "drizzle-orm";
import { UploadFileBody } from "@workspace/api-zod";

const router: IRouter = Router();

const ALLOWED_MIME = new Set([
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/webp",
  "image/gif",
  "application/pdf",
]);
const MAX_BYTES = 6 * 1024 * 1024;

router.post("/uploads", async (req, res): Promise<void> => {
  const parsed = UploadFileBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const { filename, mimeType, dataB64 } = parsed.data;
  if (!ALLOWED_MIME.has(mimeType)) {
    res.status(400).json({ error: "نوع الملف غير مدعوم (صور أو PDF فقط)" });
    return;
  }

  const cleaned = dataB64.replace(/^data:[^;]+;base64,/, "");
  let buf: Buffer;
  try {
    buf = Buffer.from(cleaned, "base64");
  } catch {
    res.status(400).json({ error: "ملف غير صالح" });
    return;
  }
  if (buf.length === 0) {
    res.status(400).json({ error: "الملف فارغ" });
    return;
  }
  if (buf.length > MAX_BYTES) {
    res.status(400).json({ error: "الملف أكبر من 6 ميجابايت" });
    return;
  }

  const uploadedByUserId = req.session?.userId ?? null;
  const [created] = await db
    .insert(attachmentsTable)
    .values({
      filename: filename.slice(0, 200),
      mimeType,
      sizeBytes: buf.length,
      data: cleaned,
      uploadedByUserId,
    })
    .returning();

  res.status(201).json({
    id: created.id,
    filename: created.filename,
    mimeType: created.mimeType,
    sizeBytes: created.sizeBytes,
    url: `/api/uploads/${created.id}`,
  });
});

// Binary file serving — admins can view any attachment, users only their own
// (uploaded by them OR referenced by an order they own).
router.get("/uploads/:id", async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  if (!Number.isFinite(id) || id <= 0) {
    res.status(400).end();
    return;
  }
  const [a] = await db.select().from(attachmentsTable).where(eq(attachmentsTable.id, id));
  if (!a) {
    res.status(404).end();
    return;
  }

  const adminId = req.session?.adminUserId;
  const userId = req.session?.userId;
  if (!adminId) {
    if (!userId) {
      res.status(401).end();
      return;
    }
    let allowed = a.uploadedByUserId === userId;
    if (!allowed) {
      // Allow if attachment is referenced by one of the user's own orders
      const ref = await db
        .select({ id: ordersTable.id })
        .from(ordersTable)
        .where(
          and(
            eq(ordersTable.userId, userId),
            or(
              eq(ordersTable.proofAttachmentId, id),
              eq(ordersTable.walletProofAttachmentId, id),
              eq(ordersTable.cryptoProofAttachmentId, id),
              eq(ordersTable.bankProofAttachmentId, id),
            )!,
          ),
        )
        .limit(1);
      allowed = ref.length > 0;
    }
    if (!allowed) {
      res.status(404).end();
      return;
    }
  }

  const buf = Buffer.from(a.data, "base64");
  res.setHeader("Content-Type", a.mimeType);
  res.setHeader("Cache-Control", "private, max-age=300");
  res.setHeader("Content-Length", buf.length.toString());
  res.end(buf);
});

export default router;
