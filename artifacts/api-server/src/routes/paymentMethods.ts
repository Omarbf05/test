import { Router, type IRouter } from "express";
import { db, paymentMethodsTable, activityLogTable } from "@workspace/db";
import { and, asc, eq, inArray, or } from "drizzle-orm";
import {
  CreatePaymentMethodBody,
  UpdatePaymentMethodBody,
  UpdatePaymentMethodParams,
  DeletePaymentMethodParams,
  ListPaymentMethodsResponse,
  UpdatePaymentMethodResponse,
  DeletePaymentMethodResponse,
  ListPublicPaymentMethodsResponse,
  ListPublicPaymentMethodsQueryParams,
} from "@workspace/api-zod";
import { getSessionAdminId } from "../lib/auth";

const router: IRouter = Router();

function serializeFull(m: typeof paymentMethodsTable.$inferSelect) {
  return {
    id: m.id,
    code: m.code,
    label: m.label,
    kind: m.kind,
    priceMode: m.priceMode,
    accountName: m.accountName,
    accountNumber: m.accountNumber,
    iban: m.iban,
    phone: m.phone,
    address: m.address,
    instructions: m.instructions,
    isActive: m.isActive,
    sortOrder: m.sortOrder,
    createdAt: m.createdAt.toISOString(),
    updatedAt: m.updatedAt.toISOString(),
  };
}

function serializePublic(m: typeof paymentMethodsTable.$inferSelect) {
  return {
    code: m.code,
    label: m.label,
    kind: m.kind,
    priceMode: m.priceMode,
    accountName: m.accountName,
    accountNumber: m.accountNumber,
    iban: m.iban,
    phone: m.phone,
    address: m.address,
    instructions: m.instructions,
  };
}

// -------- Public --------

router.get("/market/payment-methods", async (req, res): Promise<void> => {
  const q = ListPublicPaymentMethodsQueryParams.safeParse(req.query);
  const type = q.success ? q.data.type : undefined;
  const filters = [eq(paymentMethodsTable.isActive, true)];
  if (type === "buy" || type === "sell") {
    filters.push(
      or(eq(paymentMethodsTable.kind, type), eq(paymentMethodsTable.kind, "both"))!,
    );
  }
  const rows = await db
    .select()
    .from(paymentMethodsTable)
    .where(and(...filters))
    .orderBy(asc(paymentMethodsTable.sortOrder), asc(paymentMethodsTable.id));
  res.json(ListPublicPaymentMethodsResponse.parse(rows.map(serializePublic)));
});

// -------- Admin --------

router.get("/admin/payment-methods", async (_req, res): Promise<void> => {
  const rows = await db
    .select()
    .from(paymentMethodsTable)
    .orderBy(asc(paymentMethodsTable.sortOrder), asc(paymentMethodsTable.id));
  res.json(ListPaymentMethodsResponse.parse(rows.map(serializeFull)));
});

router.post("/admin/payment-methods", async (req, res): Promise<void> => {
  const parsed = CreatePaymentMethodBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const d = parsed.data;
  const code = d.code.trim().toLowerCase().replace(/[^a-z0-9_]/g, "_");
  if (!code) {
    res.status(400).json({ error: "رمز غير صالح" });
    return;
  }
  const [exists] = await db
    .select({ id: paymentMethodsTable.id })
    .from(paymentMethodsTable)
    .where(eq(paymentMethodsTable.code, code));
  if (exists) {
    res.status(400).json({ error: "هذا الرمز مستخدم مسبقاً" });
    return;
  }
  const [created] = await db
    .insert(paymentMethodsTable)
    .values({
      code,
      label: d.label.trim(),
      kind: d.kind ?? "both",
      priceMode: d.priceMode ?? "regular",
      accountName: d.accountName ?? "",
      accountNumber: d.accountNumber ?? "",
      iban: d.iban ?? "",
      phone: d.phone ?? "",
      address: d.address ?? "",
      instructions: d.instructions ?? "",
      isActive: d.isActive ?? true,
      sortOrder: d.sortOrder ?? 0,
    })
    .returning();
  const adminId = getSessionAdminId(req);
  await db.insert(activityLogTable).values({
    adminUserId: adminId,
    action: "payment_method_created",
    targetType: "payment_method",
    targetId: created.id,
    details: created.code,
  });
  res.status(201).json(UpdatePaymentMethodResponse.parse(serializeFull(created)));
});

router.patch("/admin/payment-methods/:id", async (req, res): Promise<void> => {
  const params = UpdatePaymentMethodParams.safeParse(req.params);
  const body = UpdatePaymentMethodBody.safeParse(req.body);
  if (!params.success || !body.success) {
    res.status(400).json({ error: "Invalid request" });
    return;
  }
  const d = body.data;
  const patch: Record<string, unknown> = { updatedAt: new Date() };
  for (const k of [
    "label",
    "kind",
    "priceMode",
    "accountName",
    "accountNumber",
    "iban",
    "phone",
    "address",
    "instructions",
    "isActive",
    "sortOrder",
  ] as const) {
    if (d[k] !== undefined) patch[k] = d[k];
  }
  const [updated] = await db
    .update(paymentMethodsTable)
    .set(patch)
    .where(eq(paymentMethodsTable.id, params.data.id))
    .returning();
  if (!updated) {
    res.status(404).json({ error: "غير موجود" });
    return;
  }
  const adminId = getSessionAdminId(req);
  await db.insert(activityLogTable).values({
    adminUserId: adminId,
    action: "payment_method_updated",
    targetType: "payment_method",
    targetId: updated.id,
    details: updated.code,
  });
  res.json(UpdatePaymentMethodResponse.parse(serializeFull(updated)));
});

router.delete("/admin/payment-methods/:id", async (req, res): Promise<void> => {
  const params = DeletePaymentMethodParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid request" });
    return;
  }
  const [removed] = await db
    .delete(paymentMethodsTable)
    .where(eq(paymentMethodsTable.id, params.data.id))
    .returning();
  if (!removed) {
    res.status(404).json({ error: "غير موجود" });
    return;
  }
  const adminId = getSessionAdminId(req);
  await db.insert(activityLogTable).values({
    adminUserId: adminId,
    action: "payment_method_deleted",
    targetType: "payment_method",
    targetId: removed.id,
    details: removed.code,
  });
  res.json(DeletePaymentMethodResponse.parse({ ok: true }));
});

// Suppress unused-import warning
void inArray;

export default router;
