import { Router, type IRouter } from "express";
import { db, transactionsTable } from "@workspace/db";
import { desc, eq } from "drizzle-orm";
import {
  ListMyTransactionsResponse,
  CreateDepositBody,
  CreateWithdrawalBody,
} from "@workspace/api-zod";
import { ensureDemoUser } from "../lib/currentUser";

const router: IRouter = Router();

function serialize(t: typeof transactionsTable.$inferSelect) {
  return {
    id: t.id,
    type: t.type,
    status: t.status,
    amountLyd: Number(t.amountLyd),
    amountUsdt: Number(t.amountUsdt),
    rate: Number(t.rate),
    method: t.method,
    reference: t.reference,
    createdAt: t.createdAt.toISOString(),
  };
}

router.get("/transactions", async (_req, res): Promise<void> => {
  const u = await ensureDemoUser();
  const rows = await db
    .select()
    .from(transactionsTable)
    .where(eq(transactionsTable.userId, u.id))
    .orderBy(desc(transactionsTable.createdAt));
  res.json(ListMyTransactionsResponse.parse(rows.map(serialize)));
});

router.post("/deposits", async (req, res): Promise<void> => {
  const parsed = CreateDepositBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const u = await ensureDemoUser();
  const { currency, amount, method, reference } = parsed.data;
  const [tx] = await db
    .insert(transactionsTable)
    .values({
      userId: u.id,
      type: "deposit",
      status: "pending",
      amountLyd: currency === "lyd" ? amount.toString() : "0",
      amountUsdt: currency === "usdt" ? amount.toString() : "0",
      rate: "0",
      method,
      reference: reference ?? null,
    })
    .returning();
  res.status(201).json(serialize(tx));
});

router.post("/withdrawals", async (req, res): Promise<void> => {
  const parsed = CreateWithdrawalBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const u = await ensureDemoUser();
  const { currency, amount, method, destination } = parsed.data;
  const [tx] = await db
    .insert(transactionsTable)
    .values({
      userId: u.id,
      type: "withdraw",
      status: "pending",
      amountLyd: currency === "lyd" ? amount.toString() : "0",
      amountUsdt: currency === "usdt" ? amount.toString() : "0",
      rate: "0",
      method,
      destination,
    })
    .returning();
  res.status(201).json(serialize(tx));
});

export default router;
