import { Router, type IRouter } from "express";
import { db, usersTable, walletsTable, transactionsTable } from "@workspace/db";
import { and, desc, eq, gte, sql } from "drizzle-orm";
import {
  GetAdminStatsResponse,
  GetAdminVolumeSeriesResponse,
  ListUsersResponse,
  UpdateUserStatusBody,
  UpdateUserStatusParams,
  UpdateUserStatusResponse,
  AdjustUserBalanceBody,
  AdjustUserBalanceParams,
  AdjustUserBalanceResponse,
  GetPriceSettingsResponse,
  UpdatePriceSettingsBody,
  UpdatePriceSettingsResponse,
  ListAllTransactionsResponse,
  ApproveTransactionParams,
  ApproveTransactionResponse,
  RejectTransactionParams,
  RejectTransactionResponse,
} from "@workspace/api-zod";
import { getOrCreateSettings, updateSettings } from "../lib/priceEngine";

const router: IRouter = Router();

router.get("/admin/stats", async (_req, res): Promise<void> => {
  const dayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const allUsers = await db.select().from(usersTable);
  const totalUsers = allUsers.length;
  const activeUsers = allUsers.filter((u) => u.status === "active").length;

  const last24 = await db
    .select()
    .from(transactionsTable)
    .where(gte(transactionsTable.createdAt, dayAgo));

  const trades24 = last24.filter((t) => t.type === "buy" || t.type === "sell");
  const totalVolumeLyd24h = trades24.reduce((s, t) => s + Number(t.amountLyd), 0);
  const totalVolumeUsdt24h = trades24.reduce((s, t) => s + Number(t.amountUsdt), 0);
  const profitLyd24h = trades24.reduce((s, t) => s + Number(t.marginLyd), 0);

  const allTrades = await db
    .select()
    .from(transactionsTable)
    .where(sql`${transactionsTable.type} in ('buy','sell')`);
  const profitLydAllTime = allTrades.reduce((s, t) => s + Number(t.marginLyd), 0);

  const pendingRows = await db
    .select()
    .from(transactionsTable)
    .where(eq(transactionsTable.status, "pending"));

  res.json(
    GetAdminStatsResponse.parse({
      totalUsers,
      activeUsers,
      totalVolumeLyd24h: Math.round(totalVolumeLyd24h * 100) / 100,
      totalVolumeUsdt24h: Math.round(totalVolumeUsdt24h * 100) / 100,
      profitLyd24h: Math.round(profitLyd24h * 100) / 100,
      profitLydAllTime: Math.round(profitLydAllTime * 100) / 100,
      pendingTransactions: pendingRows.length,
      totalTrades24h: trades24.length,
    }),
  );
});

router.get("/admin/volume-series", async (_req, res): Promise<void> => {
  const days = 14;
  const start = new Date();
  start.setUTCHours(0, 0, 0, 0);
  start.setUTCDate(start.getUTCDate() - (days - 1));

  const rows = await db
    .select()
    .from(transactionsTable)
    .where(
      and(
        gte(transactionsTable.createdAt, start),
        sql`${transactionsTable.type} in ('buy','sell')`,
      ),
    );

  const buckets = new Map<string, { volumeLyd: number; profitLyd: number; trades: number }>();
  for (let i = 0; i < days; i++) {
    const d = new Date(start);
    d.setUTCDate(start.getUTCDate() + i);
    buckets.set(d.toISOString().slice(0, 10), { volumeLyd: 0, profitLyd: 0, trades: 0 });
  }
  for (const r of rows) {
    const key = r.createdAt.toISOString().slice(0, 10);
    const b = buckets.get(key);
    if (!b) continue;
    b.volumeLyd += Number(r.amountLyd);
    b.profitLyd += Number(r.marginLyd);
    b.trades += 1;
  }

  res.json(
    GetAdminVolumeSeriesResponse.parse(
      [...buckets.entries()].map(([date, b]) => ({
        date,
        volumeLyd: Math.round(b.volumeLyd * 100) / 100,
        profitLyd: Math.round(b.profitLyd * 100) / 100,
        trades: b.trades,
      })),
    ),
  );
});

router.get("/admin/users", async (_req, res): Promise<void> => {
  const rows = await db
    .select({
      id: usersTable.id,
      name: usersTable.name,
      phone: usersTable.phone,
      status: usersTable.status,
      createdAt: usersTable.createdAt,
      lyd: walletsTable.lydBalance,
      usdt: walletsTable.usdtBalance,
    })
    .from(usersTable)
    .leftJoin(walletsTable, eq(walletsTable.userId, usersTable.id))
    .orderBy(desc(usersTable.createdAt));

  res.json(
    ListUsersResponse.parse(
      rows.map((r) => ({
        id: r.id,
        name: r.name,
        phone: r.phone,
        status: r.status,
        createdAt: r.createdAt.toISOString(),
        wallet: {
          lydBalance: Number(r.lyd ?? 0),
          usdtBalance: Number(r.usdt ?? 0),
        },
      })),
    ),
  );
});

async function userWithWallet(id: number) {
  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, id));
  const [wallet] = await db.select().from(walletsTable).where(eq(walletsTable.userId, id));
  return {
    id: user.id,
    name: user.name,
    phone: user.phone,
    status: user.status,
    createdAt: user.createdAt.toISOString(),
    wallet: {
      lydBalance: Number(wallet?.lydBalance ?? 0),
      usdtBalance: Number(wallet?.usdtBalance ?? 0),
    },
  };
}

router.patch("/admin/users/:id/status", async (req, res): Promise<void> => {
  const params = UpdateUserStatusParams.safeParse(req.params);
  const body = UpdateUserStatusBody.safeParse(req.body);
  if (!params.success || !body.success) {
    res.status(400).json({ error: "Invalid request" });
    return;
  }
  await db
    .update(usersTable)
    .set({ status: body.data.status })
    .where(eq(usersTable.id, params.data.id));
  res.json(UpdateUserStatusResponse.parse(await userWithWallet(params.data.id)));
});

router.post("/admin/users/:id/adjust-balance", async (req, res): Promise<void> => {
  const params = AdjustUserBalanceParams.safeParse(req.params);
  const body = AdjustUserBalanceBody.safeParse(req.body);
  if (!params.success || !body.success) {
    res.status(400).json({ error: "Invalid request" });
    return;
  }
  const [wallet] = await db
    .select()
    .from(walletsTable)
    .where(eq(walletsTable.userId, params.data.id));
  if (!wallet) {
    await db.insert(walletsTable).values({ userId: params.data.id });
  }
  const current = wallet
    ? body.data.currency === "lyd"
      ? Number(wallet.lydBalance)
      : Number(wallet.usdtBalance)
    : 0;
  const next = Math.max(0, current + body.data.delta);
  const set =
    body.data.currency === "lyd"
      ? { lydBalance: next.toString(), updatedAt: new Date() }
      : { usdtBalance: next.toString(), updatedAt: new Date() };
  await db
    .update(walletsTable)
    .set(set)
    .where(eq(walletsTable.userId, params.data.id));
  res.json(AdjustUserBalanceResponse.parse(await userWithWallet(params.data.id)));
});

function settingsToResponse(s: Awaited<ReturnType<typeof getOrCreateSettings>>) {
  return {
    autoPricing: s.autoPricing,
    source: s.source,
    floosApiUrl: s.floosApiUrl,
    intervalSeconds: s.intervalSeconds,
    buyMarginPercent: Number(s.buyMarginPercent),
    sellMarginPercent: Number(s.sellMarginPercent),
    manualPrice: s.manualPrice == null ? null : Number(s.manualPrice),
    usdtDepositAddress: s.usdtDepositAddress ?? "",
    dailyTradeLimitLyd: Number(s.dailyTradeLimitLyd),
    updatedAt: s.updatedAt.toISOString(),
  };
}

router.get("/admin/settings", async (_req, res): Promise<void> => {
  const s = await getOrCreateSettings();
  res.json(GetPriceSettingsResponse.parse(settingsToResponse(s)));
});

router.put("/admin/settings", async (req, res): Promise<void> => {
  const body = UpdatePriceSettingsBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }
  const patch: Record<string, unknown> = {};
  if (body.data.autoPricing !== undefined) patch.autoPricing = body.data.autoPricing;
  if (body.data.source !== undefined) patch.source = body.data.source;
  if (body.data.floosApiUrl !== undefined) patch.floosApiUrl = body.data.floosApiUrl;
  if (body.data.intervalSeconds !== undefined) patch.intervalSeconds = body.data.intervalSeconds;
  if (body.data.buyMarginPercent !== undefined)
    patch.buyMarginPercent = body.data.buyMarginPercent.toString();
  if (body.data.sellMarginPercent !== undefined)
    patch.sellMarginPercent = body.data.sellMarginPercent.toString();
  if (body.data.manualPrice !== undefined)
    patch.manualPrice = body.data.manualPrice == null ? null : body.data.manualPrice.toString();
  if (body.data.usdtDepositAddress !== undefined)
    patch.usdtDepositAddress = body.data.usdtDepositAddress.trim();
  if (body.data.dailyTradeLimitLyd !== undefined)
    patch.dailyTradeLimitLyd = body.data.dailyTradeLimitLyd.toString();
  const updated = await updateSettings(patch);
  res.json(UpdatePriceSettingsResponse.parse(settingsToResponse(updated)));
});

router.get("/admin/transactions", async (_req, res): Promise<void> => {
  const rows = await db
    .select({
      id: transactionsTable.id,
      userId: transactionsTable.userId,
      userName: usersTable.name,
      type: transactionsTable.type,
      status: transactionsTable.status,
      amountLyd: transactionsTable.amountLyd,
      amountUsdt: transactionsTable.amountUsdt,
      rate: transactionsTable.rate,
      method: transactionsTable.method,
      reference: transactionsTable.reference,
      createdAt: transactionsTable.createdAt,
    })
    .from(transactionsTable)
    .leftJoin(usersTable, eq(usersTable.id, transactionsTable.userId))
    .orderBy(desc(transactionsTable.createdAt));

  res.json(
    ListAllTransactionsResponse.parse(
      rows.map((r) => ({
        id: r.id,
        userId: r.userId,
        userName: r.userName ?? "—",
        type: r.type,
        status: r.status,
        amountLyd: Number(r.amountLyd),
        amountUsdt: Number(r.amountUsdt),
        rate: Number(r.rate),
        method: r.method,
        reference: r.reference,
        createdAt: r.createdAt.toISOString(),
      })),
    ),
  );
});

async function adminTxResponse(id: number) {
  const [r] = await db
    .select({
      id: transactionsTable.id,
      userId: transactionsTable.userId,
      userName: usersTable.name,
      type: transactionsTable.type,
      status: transactionsTable.status,
      amountLyd: transactionsTable.amountLyd,
      amountUsdt: transactionsTable.amountUsdt,
      rate: transactionsTable.rate,
      method: transactionsTable.method,
      reference: transactionsTable.reference,
      createdAt: transactionsTable.createdAt,
    })
    .from(transactionsTable)
    .leftJoin(usersTable, eq(usersTable.id, transactionsTable.userId))
    .where(eq(transactionsTable.id, id));
  return {
    id: r.id,
    userId: r.userId,
    userName: r.userName ?? "—",
    type: r.type,
    status: r.status,
    amountLyd: Number(r.amountLyd),
    amountUsdt: Number(r.amountUsdt),
    rate: Number(r.rate),
    method: r.method,
    reference: r.reference,
    createdAt: r.createdAt.toISOString(),
  };
}

router.post("/admin/transactions/:id/approve", async (req, res): Promise<void> => {
  const params = ApproveTransactionParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const id = params.data.id;
  try {
    await db.transaction(async (trx) => {
      const [tx] = await trx
        .select()
        .from(transactionsTable)
        .where(eq(transactionsTable.id, id))
        .for("update");
      if (!tx) throw new Error("NOT_FOUND");
      if (tx.status !== "pending") return;

      let [wallet] = await trx
        .select()
        .from(walletsTable)
        .where(eq(walletsTable.userId, tx.userId))
        .for("update");
      if (!wallet) {
        [wallet] = await trx.insert(walletsTable).values({ userId: tx.userId }).returning();
      }
      let newLyd = Number(wallet.lydBalance);
      let newUsdt = Number(wallet.usdtBalance);
      const lyd = Number(tx.amountLyd);
      const usdt = Number(tx.amountUsdt);

      if (tx.type === "deposit") {
        newLyd += lyd;
        newUsdt += usdt;
      } else if (tx.type === "withdraw") {
        if (lyd > newLyd || usdt > newUsdt) throw new Error("INSUFFICIENT");
        newLyd -= lyd;
        newUsdt -= usdt;
      }

      await trx
        .update(walletsTable)
        .set({
          lydBalance: (Math.round(newLyd * 10000) / 10000).toString(),
          usdtBalance: (Math.round(newUsdt * 10000) / 10000).toString(),
          updatedAt: new Date(),
        })
        .where(eq(walletsTable.userId, tx.userId));

      await trx
        .update(transactionsTable)
        .set({ status: "completed" })
        .where(eq(transactionsTable.id, id));
    });
  } catch (err) {
    const msg = (err as Error).message;
    if (msg === "NOT_FOUND") { res.status(404).json({ error: "غير موجود" }); return; }
    if (msg === "INSUFFICIENT") { res.status(400).json({ error: "الرصيد غير كافٍ للسحب" }); return; }
    throw err;
  }
  res.json(ApproveTransactionResponse.parse(await adminTxResponse(id)));
});

router.post("/admin/transactions/:id/reject", async (req, res): Promise<void> => {
  const params = RejectTransactionParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  await db
    .update(transactionsTable)
    .set({ status: "rejected" })
    .where(eq(transactionsTable.id, params.data.id));
  res.json(RejectTransactionResponse.parse(await adminTxResponse(params.data.id)));
});

export default router;
