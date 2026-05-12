import { Router, type IRouter } from "express";
import { db, walletsTable, transactionsTable, usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import {
  BuyUsdtBody,
  SellUsdtBody,
  GetTradeQuoteBody,
  BuyUsdtResponse,
  SellUsdtResponse,
  GetTradeQuoteResponse,
} from "@workspace/api-zod";
import { getCurrentPrice } from "../lib/priceEngine";
import { getSessionUserId, ensureWallet } from "../lib/auth";

const router: IRouter = Router();

function round(n: number, d = 4): number {
  const m = 10 ** d;
  return Math.round(n * m) / m;
}

function computeAmounts(
  side: "buy" | "sell",
  mode: "lyd" | "usdt",
  amount: number,
  buyPrice: number,
  sellPrice: number,
) {
  const rate = side === "buy" ? buyPrice : sellPrice;
  let lyd: number;
  let usdt: number;
  if (mode === "lyd") {
    lyd = amount;
    usdt = amount / rate;
  } else {
    usdt = amount;
    lyd = amount * rate;
  }
  return { lyd: round(lyd), usdt: round(usdt), rate };
}

router.post("/trade/quote", async (req, res): Promise<void> => {
  const parsed = GetTradeQuoteBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const { side, mode, amount } = parsed.data;
  const p = await getCurrentPrice();
  const { lyd, usdt, rate } = computeAmounts(side, mode, amount, p.buyPrice, p.sellPrice);
  res.json(
    GetTradeQuoteResponse.parse({
      side,
      lydAmount: lyd,
      usdtAmount: usdt,
      rate,
    }),
  );
});

router.post("/trade/buy", async (req, res): Promise<void> => {
  const parsed = BuyUsdtBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const userId = getSessionUserId(req);
  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, userId));
  if (!user) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  if (user.status === "frozen") {
    res.status(403).json({ error: "الحساب مجمّد" });
    return;
  }
  await ensureWallet(userId);

  const p = await getCurrentPrice();
  const { lyd, usdt, rate } = computeAmounts("buy", parsed.data.mode, parsed.data.amount, p.buyPrice, p.sellPrice);

  const margin = round(usdt * (p.buyPrice - p.apiPrice));
  let tx: typeof transactionsTable.$inferSelect;
  try {
    tx = await db.transaction(async (trx) => {
      const [wallet] = await trx.select().from(walletsTable).where(eq(walletsTable.userId, userId)).for("update");
      const lydBal = Number(wallet.lydBalance);
      if (lydBal < lyd) throw new Error("INSUFFICIENT_LYD");
      const newLyd = round(lydBal - lyd);
      const newUsdt = round(Number(wallet.usdtBalance) + usdt);
      await trx
        .update(walletsTable)
        .set({ lydBalance: newLyd.toString(), usdtBalance: newUsdt.toString(), updatedAt: new Date() })
        .where(eq(walletsTable.userId, userId));
      const [created] = await trx
        .insert(transactionsTable)
        .values({
          userId,
          type: "buy",
          status: "completed",
          amountLyd: lyd.toString(),
          amountUsdt: usdt.toString(),
          rate: rate.toString(),
          marginLyd: margin.toString(),
        })
        .returning();
      return created;
    });
  } catch (err) {
    if ((err as Error).message === "INSUFFICIENT_LYD") {
      res.status(400).json({ error: "رصيد الدينار غير كافٍ" });
      return;
    }
    throw err;
  }

  res.json(
    BuyUsdtResponse.parse({
      id: tx.id,
      type: tx.type,
      status: tx.status,
      amountLyd: Number(tx.amountLyd),
      amountUsdt: Number(tx.amountUsdt),
      rate: Number(tx.rate),
      method: tx.method,
      reference: tx.reference,
      createdAt: tx.createdAt.toISOString(),
    }),
  );
});

router.post("/trade/sell", async (req, res): Promise<void> => {
  const parsed = SellUsdtBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const userId = getSessionUserId(req);
  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, userId));
  if (!user) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  if (user.status === "frozen") {
    res.status(403).json({ error: "الحساب مجمّد" });
    return;
  }
  await ensureWallet(userId);

  const p = await getCurrentPrice();
  const { lyd, usdt, rate } = computeAmounts("sell", parsed.data.mode, parsed.data.amount, p.buyPrice, p.sellPrice);

  const margin = round(usdt * (p.apiPrice - p.sellPrice));
  let tx: typeof transactionsTable.$inferSelect;
  try {
    tx = await db.transaction(async (trx) => {
      const [wallet] = await trx.select().from(walletsTable).where(eq(walletsTable.userId, userId)).for("update");
      const usdtBal = Number(wallet.usdtBalance);
      if (usdtBal < usdt) throw new Error("INSUFFICIENT_USDT");
      const newUsdt = round(usdtBal - usdt);
      const newLyd = round(Number(wallet.lydBalance) + lyd);
      await trx
        .update(walletsTable)
        .set({ lydBalance: newLyd.toString(), usdtBalance: newUsdt.toString(), updatedAt: new Date() })
        .where(eq(walletsTable.userId, userId));
      const [created] = await trx
        .insert(transactionsTable)
        .values({
          userId,
          type: "sell",
          status: "completed",
          amountLyd: lyd.toString(),
          amountUsdt: usdt.toString(),
          rate: rate.toString(),
          marginLyd: margin.toString(),
        })
        .returning();
      return created;
    });
  } catch (err) {
    if ((err as Error).message === "INSUFFICIENT_USDT") {
      res.status(400).json({ error: "رصيد USDT غير كافٍ" });
      return;
    }
    throw err;
  }

  res.json(
    SellUsdtResponse.parse({
      id: tx.id,
      type: tx.type,
      status: tx.status,
      amountLyd: Number(tx.amountLyd),
      amountUsdt: Number(tx.amountUsdt),
      rate: Number(tx.rate),
      method: tx.method,
      reference: tx.reference,
      createdAt: tx.createdAt.toISOString(),
    }),
  );
});

export default router;
