import { Router, type IRouter } from "express";
import { db, walletsTable, transactionsTable } from "@workspace/db";
import { desc, eq } from "drizzle-orm";
import { GetDashboardSummaryResponse } from "@workspace/api-zod";
import { getSessionUserId, ensureWallet } from "../lib/auth";
import { getCurrentPrice, getRecentTicks } from "../lib/priceEngine";

const router: IRouter = Router();

router.get("/dashboard/summary", async (req, res): Promise<void> => {
  const userId = getSessionUserId(req);
  await ensureWallet(userId);
  const [wallet] = await db.select().from(walletsTable).where(eq(walletsTable.userId, userId));
  const ticks = await getRecentTicks(60);
  const recent = await db
    .select()
    .from(transactionsTable)
    .where(eq(transactionsTable.userId, userId))
    .orderBy(desc(transactionsTable.createdAt))
    .limit(5);
  const price = await getCurrentPrice();

  const lyd = Number(wallet.lydBalance);
  const usdt = Number(wallet.usdtBalance);
  const totalValueLyd = lyd + usdt * price.sellPrice;

  let todayChangePercent = 0;
  if (ticks.length >= 2) {
    const first = Number(ticks[0].buyPrice);
    const last = Number(ticks[ticks.length - 1].buyPrice);
    if (first > 0) todayChangePercent = ((last - first) / first) * 100;
  }

  res.json(
    GetDashboardSummaryResponse.parse({
      wallet: { lydBalance: lyd, usdtBalance: usdt },
      totalValueLyd: Math.round(totalValueLyd * 100) / 100,
      todayChangePercent: Math.round(todayChangePercent * 100) / 100,
      recentTransactions: recent.map((t) => ({
        id: t.id,
        type: t.type,
        status: t.status,
        amountLyd: Number(t.amountLyd),
        amountUsdt: Number(t.amountUsdt),
        rate: Number(t.rate),
        method: t.method,
        reference: t.reference,
        createdAt: t.createdAt.toISOString(),
      })),
      history: ticks.map((t) => ({
        timestamp: t.createdAt.toISOString(),
        buyPrice: Number(t.buyPrice),
        sellPrice: Number(t.sellPrice),
      })),
    }),
  );
});

export default router;
