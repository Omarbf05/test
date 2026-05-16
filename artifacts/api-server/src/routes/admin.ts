import { Router, type IRouter } from "express";
import { db, usersTable, ordersTable, activityLogTable, feedbackTable } from "@workspace/db";
import { and, desc, eq, gte, ilike, or, sql } from "drizzle-orm";
import {
  GetAdminStatsResponse,
  ListAdminOrdersQueryParams,
  ListAdminOrdersResponse,
  GetAdminOrderParams,
  GetAdminOrderResponse,
  UpdateOrderStatusParams,
  UpdateOrderStatusBody,
  UpdateOrderStatusResponse,
  ListUsersResponse,
  GetAdminUserParams,
  GetAdminUserResponse,
  UpdateUserStatusParams,
  UpdateUserStatusBody,
  UpdateUserStatusResponse,
  GetSettingsResponse,
  UpdateSettingsBody,
  UpdateSettingsResponse,
  ListActivityLogResponse,
  ListAdminFeedbackResponse,
} from "@workspace/api-zod";
import { getOrCreateSettings, updateSettings } from "../lib/priceEngine";
import { serializeOrder, attachmentUrl } from "../lib/orders";
import { getSessionAdminId } from "../lib/auth";
import { notifyAdminOrderStatusChanged } from "../lib/telegram";

const router: IRouter = Router();

async function logAction(
  adminUserId: number,
  action: string,
  targetType: string,
  targetId: number | null,
  details?: string,
): Promise<void> {
  await db.insert(activityLogTable).values({
    adminUserId,
    action,
    targetType,
    targetId,
    details: details ?? null,
  });
}

// ---------------- Stats ----------------

router.get("/admin/stats", async (_req, res): Promise<void> => {
  const dayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);

  const allUsers = await db.select().from(usersTable).where(eq(usersTable.role, "user"));
  const totalUsers = allUsers.length;
  const activeUsers = allUsers.filter((u) => u.status === "active").length;

  const todayRows = await db
    .select()
    .from(ordersTable)
    .where(gte(ordersTable.createdAt, startOfDay));
  const ordersToday = todayRows.length;
  const buyOrdersToday = todayRows.filter((o) => o.type === "buy").length;
  const sellOrdersToday = todayRows.filter((o) => o.type === "sell").length;

  const allOrders = await db.select().from(ordersTable);
  const pendingOrders = allOrders.filter((o) => o.status === "pending").length;
  const processingOrders = allOrders.filter((o) => o.status === "processing").length;
  const completedOrders = allOrders.filter((o) => o.status === "completed").length;
  const rejectedOrders = allOrders.filter((o) => o.status === "rejected").length;

  const last24 = allOrders.filter(
    (o) => o.status === "completed" && o.createdAt >= dayAgo,
  );
  const volumeLyd24h = last24.reduce((s, o) => s + Number(o.amountLyd), 0);
  const volumeUsdt24h = last24.reduce((s, o) => s + Number(o.amountUsdt), 0);

  res.json(
    GetAdminStatsResponse.parse({
      totalUsers,
      activeUsers,
      ordersToday,
      buyOrdersToday,
      sellOrdersToday,
      pendingOrders,
      processingOrders,
      completedOrders,
      rejectedOrders,
      volumeLyd24h: Math.round(volumeLyd24h * 100) / 100,
      volumeUsdt24h: Math.round(volumeUsdt24h * 100) / 100,
    }),
  );
});

// ---------------- Orders ----------------

function adminOrderRow(o: typeof ordersTable.$inferSelect, user: { name: string; phone: string }) {
  return {
    ...serializeOrder(o),
    userId: o.userId,
    userName: user.name,
    userPhone: user.phone,
  };
}

router.get("/admin/orders", async (req, res): Promise<void> => {
  const q = ListAdminOrdersQueryParams.safeParse(req.query);
  if (!q.success) {
    res.status(400).json({ error: q.error.message });
    return;
  }
  const filters = [];
  if (q.data.status) filters.push(eq(ordersTable.status, q.data.status as "pending"));
  if (q.data.type) filters.push(eq(ordersTable.type, q.data.type as "buy"));
  if (q.data.q) {
    const term = `%${q.data.q}%`;
    filters.push(
      or(
        ilike(ordersTable.orderCode, term),
        ilike(usersTable.name, term),
        ilike(usersTable.phone, term),
      )!,
    );
  }
  const rows = await db
    .select({
      o: ordersTable,
      uName: usersTable.name,
      uPhone: usersTable.phone,
    })
    .from(ordersTable)
    .leftJoin(usersTable, eq(usersTable.id, ordersTable.userId))
    .where(filters.length ? and(...filters) : undefined)
    .orderBy(desc(ordersTable.createdAt))
    .limit(500);

  res.json(
    ListAdminOrdersResponse.parse(
      rows.map((r) =>
        adminOrderRow(r.o, { name: r.uName ?? "—", phone: r.uPhone ?? "—" }),
      ),
    ),
  );
});

router.get("/admin/orders/:id", async (req, res): Promise<void> => {
  const params = GetAdminOrderParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const [r] = await db
    .select({
      o: ordersTable,
      uName: usersTable.name,
      uPhone: usersTable.phone,
    })
    .from(ordersTable)
    .leftJoin(usersTable, eq(usersTable.id, ordersTable.userId))
    .where(eq(ordersTable.id, params.data.id));
  if (!r) {
    res.status(404).json({ error: "غير موجود" });
    return;
  }
  let processedByAdminName: string | null = null;
  if (r.o.processedByAdminId) {
    const [admin] = await db
      .select()
      .from(usersTable)
      .where(eq(usersTable.id, r.o.processedByAdminId));
    processedByAdminName = admin?.name ?? null;
  }
  res.json(
    GetAdminOrderResponse.parse({
      ...adminOrderRow(r.o, { name: r.uName ?? "—", phone: r.uPhone ?? "—" }),
      ipAddress: r.o.ipAddress,
      userAgent: r.o.userAgent,
      processedByAdminId: r.o.processedByAdminId,
      processedByAdminName,
      processedAt: r.o.processedAt ? r.o.processedAt.toISOString() : null,
    }),
  );
});

// Allowed transitions: pending→{processing,completed,rejected};
// processing→{completed,rejected}; terminal states (completed,rejected) are locked.
const ALLOWED_TRANSITIONS: Record<string, ReadonlyArray<string>> = {
  pending: ["processing", "completed", "rejected"],
  processing: ["completed", "rejected"],
  completed: [],
  rejected: [],
};

router.patch("/admin/orders/:id/status", async (req, res): Promise<void> => {
  const params = UpdateOrderStatusParams.safeParse(req.params);
  const body = UpdateOrderStatusBody.safeParse(req.body);
  if (!params.success || !body.success) {
    res.status(400).json({ error: "Invalid request" });
    return;
  }
  const adminId = getSessionAdminId(req);
  const target = body.data.status;
  const reason = body.data.rejectionReason?.trim();
  if (target === "rejected" && !reason) {
    res.status(400).json({ error: "سبب الرفض مطلوب" });
    return;
  }

  type TxResult =
    | { kind: "missing" }
    | { kind: "conflict"; from: string }
    | { kind: "ok"; row: typeof ordersTable.$inferSelect; previousStatus: string };

  const result: TxResult = await db.transaction(async (tx) => {
    const [current] = await tx
      .select()
      .from(ordersTable)
      .where(eq(ordersTable.id, params.data.id))
      .for("update");
    if (!current) return { kind: "missing" };
    const allowed = ALLOWED_TRANSITIONS[current.status] ?? [];
    if (!allowed.includes(target)) return { kind: "conflict", from: current.status };
    const [next] = await tx
      .update(ordersTable)
      .set({
        status: target,
        rejectionReason: target === "rejected" ? reason ?? null : null,
        processedByAdminId: adminId,
        processedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(ordersTable.id, current.id))
      .returning();
    return { kind: "ok", row: next!, previousStatus: current.status };
  });

  if (result.kind === "missing") {
    res.status(404).json({ error: "غير موجود" });
    return;
  }
  if (result.kind === "conflict") {
    res.status(409).json({
      error: `لا يمكن نقل الطلب من حالة ${result.from} إلى ${target}`,
    });
    return;
  }
  const next = result.row;
  await logAction(adminId, `order_${target}`, "order", next.id, next.orderCode);
  const [u] = await db.select().from(usersTable).where(eq(usersTable.id, next.userId));
  // Fire-and-forget Telegram notification (don't block the response).
  if (u) {
    void notifyAdminOrderStatusChanged(
      {
        id: next.id,
        orderCode: next.orderCode,
        type: next.type,
        status: next.status,
        amountLyd: next.amountLyd,
        amountUsdt: next.amountUsdt,
        rate: next.rate,
        paymentMethod: next.paymentMethod,
        rejectionReason: next.rejectionReason,
      },
      { id: u.id, name: u.name, phone: u.phone, email: u.email },
      result.previousStatus,
    ).catch((err) =>
      req.log.warn({ err }, "Failed to send admin order-status Telegram notification"),
    );
  }
  res.json(
    UpdateOrderStatusResponse.parse(
      adminOrderRow(next, { name: u?.name ?? "—", phone: u?.phone ?? "—" }),
    ),
  );
});

// ---------------- Users ----------------

router.get("/admin/users", async (_req, res): Promise<void> => {
  const users = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.role, "user"))
    .orderBy(desc(usersTable.createdAt));

  const stats = await db
    .select({
      userId: ordersTable.userId,
      total: sql<number>`count(*)::int`,
      completed: sql<number>`sum(case when ${ordersTable.status} = 'completed' then 1 else 0 end)::int`,
      volume: sql<number>`coalesce(sum(case when ${ordersTable.status} = 'completed' then ${ordersTable.amountLyd} else 0 end), 0)::float`,
    })
    .from(ordersTable)
    .groupBy(ordersTable.userId);
  const byUser = new Map(stats.map((s) => [s.userId, s]));

  res.json(
    ListUsersResponse.parse(
      users.map((u) => {
        const s = byUser.get(u.id);
        return {
          id: u.id,
          name: u.name,
          phone: u.phone,
          status: u.status,
          createdAt: u.createdAt.toISOString(),
          totalOrders: s?.total ?? 0,
          completedOrders: s?.completed ?? 0,
          totalVolumeLyd: Math.round((s?.volume ?? 0) * 100) / 100,
        };
      }),
    ),
  );
});

router.get("/admin/users/:id", async (req, res): Promise<void> => {
  const params = GetAdminUserParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const [u] = await db.select().from(usersTable).where(eq(usersTable.id, params.data.id));
  if (!u || u.role !== "user") {
    res.status(404).json({ error: "غير موجود" });
    return;
  }
  const orders = await db
    .select()
    .from(ordersTable)
    .where(eq(ordersTable.userId, u.id))
    .orderBy(desc(ordersTable.createdAt));
  const completed = orders.filter((o) => o.status === "completed");
  const totalVolumeLyd = completed.reduce((s, o) => s + Number(o.amountLyd), 0);
  res.json(
    GetAdminUserResponse.parse({
      id: u.id,
      name: u.name,
      phone: u.phone,
      status: u.status,
      createdAt: u.createdAt.toISOString(),
      totalOrders: orders.length,
      completedOrders: completed.length,
      totalVolumeLyd: Math.round(totalVolumeLyd * 100) / 100,
      orders: orders.map(serializeOrder),
    }),
  );
});

router.patch("/admin/users/:id/status", async (req, res): Promise<void> => {
  const params = UpdateUserStatusParams.safeParse(req.params);
  const body = UpdateUserStatusBody.safeParse(req.body);
  if (!params.success || !body.success) {
    res.status(400).json({ error: "Invalid request" });
    return;
  }
  const adminId = getSessionAdminId(req);
  await db
    .update(usersTable)
    .set({ status: body.data.status })
    .where(eq(usersTable.id, params.data.id));
  await logAction(adminId, `user_${body.data.status}`, "user", params.data.id);

  const orders = await db
    .select()
    .from(ordersTable)
    .where(eq(ordersTable.userId, params.data.id));
  const completed = orders.filter((o) => o.status === "completed");
  const [u] = await db.select().from(usersTable).where(eq(usersTable.id, params.data.id));
  res.json(
    UpdateUserStatusResponse.parse({
      id: u.id,
      name: u.name,
      phone: u.phone,
      status: u.status,
      createdAt: u.createdAt.toISOString(),
      totalOrders: orders.length,
      completedOrders: completed.length,
      totalVolumeLyd: Math.round(completed.reduce((s, o) => s + Number(o.amountLyd), 0) * 100) / 100,
    }),
  );
});

// ---------------- Settings ----------------

function settingsToResponse(s: Awaited<ReturnType<typeof getOrCreateSettings>>) {
  return {
    autoPricing: s.autoPricing,
    source: s.source,
    floosApiUrl: s.floosApiUrl,
    fulusApiUrl: s.fulusApiUrl,
    intervalSeconds: s.intervalSeconds,
    buyMarginPercent: Number(s.buyMarginPercent),
    sellMarginPercent: Number(s.sellMarginPercent),
    bankTransferBuyMarkup: Number(s.bankTransferBuyMarkup),
    manualPrice: s.manualPrice == null ? null : Number(s.manualPrice),
    usdtDepositAddress: s.usdtDepositAddress ?? "",
    buyEnabled: s.buyEnabled,
    sellEnabled: s.sellEnabled,
    paymentMethodsBuy: s.paymentMethodsBuy,
    paymentMethodsSell: s.paymentMethodsSell,
    minOrderLyd: Number(s.minOrderLyd),
    maxOrderLyd: Number(s.maxOrderLyd),
    bankInstructions: s.bankInstructions ?? "",
    supportPhone: s.supportPhone ?? "",
    supportWhatsapp: s.supportWhatsapp ?? "",
    supportEmail: s.supportEmail ?? "",
    updatedAt: s.updatedAt.toISOString(),
  };
}

router.get("/admin/settings", async (_req, res): Promise<void> => {
  const s = await getOrCreateSettings();
  res.json(GetSettingsResponse.parse(settingsToResponse(s)));
});

router.put("/admin/settings", async (req, res): Promise<void> => {
  const body = UpdateSettingsBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }
  const adminId = getSessionAdminId(req);
  const patch: Record<string, unknown> = {};
  const d = body.data;
  if (d.autoPricing !== undefined) patch.autoPricing = d.autoPricing;
  if (d.source !== undefined) patch.source = d.source;
  if (d.floosApiUrl !== undefined) patch.floosApiUrl = d.floosApiUrl;
  if (d.fulusApiUrl !== undefined) patch.fulusApiUrl = d.fulusApiUrl;
  if (d.intervalSeconds !== undefined) patch.intervalSeconds = d.intervalSeconds;
  if (d.buyMarginPercent !== undefined) patch.buyMarginPercent = d.buyMarginPercent.toString();
  if (d.sellMarginPercent !== undefined) patch.sellMarginPercent = d.sellMarginPercent.toString();
  if (d.bankTransferBuyMarkup !== undefined) patch.bankTransferBuyMarkup = d.bankTransferBuyMarkup.toString();
  if (d.manualPrice !== undefined)
    patch.manualPrice = d.manualPrice == null ? null : d.manualPrice.toString();
  if (d.usdtDepositAddress !== undefined) patch.usdtDepositAddress = d.usdtDepositAddress.trim();
  if (d.buyEnabled !== undefined) patch.buyEnabled = d.buyEnabled;
  if (d.sellEnabled !== undefined) patch.sellEnabled = d.sellEnabled;
  if (d.paymentMethodsBuy !== undefined) patch.paymentMethodsBuy = d.paymentMethodsBuy;
  if (d.paymentMethodsSell !== undefined) patch.paymentMethodsSell = d.paymentMethodsSell;
  if (d.minOrderLyd !== undefined) patch.minOrderLyd = d.minOrderLyd.toString();
  if (d.maxOrderLyd !== undefined) patch.maxOrderLyd = d.maxOrderLyd.toString();
  if (d.bankInstructions !== undefined) patch.bankInstructions = d.bankInstructions;
  if (d.supportPhone !== undefined) patch.supportPhone = d.supportPhone.trim();
  if (d.supportWhatsapp !== undefined) patch.supportWhatsapp = d.supportWhatsapp.trim();
  if (d.supportEmail !== undefined) patch.supportEmail = d.supportEmail.trim();
  const updated = await updateSettings(patch);
  await logAction(adminId, "settings_updated", "settings", null);
  res.json(UpdateSettingsResponse.parse(settingsToResponse(updated)));
});

// ---------------- Activity log ----------------

router.get("/admin/activity-log", async (_req, res): Promise<void> => {
  const rows = await db
    .select({
      id: activityLogTable.id,
      adminUserId: activityLogTable.adminUserId,
      adminName: usersTable.name,
      action: activityLogTable.action,
      targetType: activityLogTable.targetType,
      targetId: activityLogTable.targetId,
      details: activityLogTable.details,
      createdAt: activityLogTable.createdAt,
    })
    .from(activityLogTable)
    .leftJoin(usersTable, eq(usersTable.id, activityLogTable.adminUserId))
    .orderBy(desc(activityLogTable.createdAt))
    .limit(200);

  res.json(
    ListActivityLogResponse.parse(
      rows.map((r) => ({
        id: r.id,
        adminUserId: r.adminUserId,
        adminName: r.adminName ?? "—",
        action: r.action,
        targetType: r.targetType,
        targetId: r.targetId,
        details: r.details,
        createdAt: r.createdAt.toISOString(),
      })),
    ),
  );
});

// ---------------- Feedback ----------------

router.get("/admin/feedback", async (_req, res): Promise<void> => {
  const rows = await db
    .select({
      id: feedbackTable.id,
      rating: feedbackTable.rating,
      comment: feedbackTable.comment,
      createdAt: feedbackTable.createdAt,
      userId: feedbackTable.userId,
      userName: usersTable.name,
      userPhone: usersTable.phone,
    })
    .from(feedbackTable)
    .leftJoin(usersTable, eq(usersTable.id, feedbackTable.userId))
    .orderBy(desc(feedbackTable.createdAt))
    .limit(500);

  res.json(
    ListAdminFeedbackResponse.parse(
      rows.map((r) => ({
        id: r.id,
        rating: r.rating,
        comment: r.comment,
        createdAt: r.createdAt.toISOString(),
        userId: r.userId,
        userName: r.userName,
        userPhone: r.userPhone,
      })),
    ),
  );
});

// Suppress unused-import warning for attachmentUrl in this file
void attachmentUrl;

export default router;
