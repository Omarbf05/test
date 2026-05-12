import { Router, type IRouter } from "express";
import { db, usersTable, walletsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { GetMeResponse } from "@workspace/api-zod";
import { getSessionUserId, ensureWallet } from "../lib/auth";

const router: IRouter = Router();

router.get("/me", async (req, res): Promise<void> => {
  const userId = getSessionUserId(req);
  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, userId));
  if (!user) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  await ensureWallet(userId);
  const [wallet] = await db.select().from(walletsTable).where(eq(walletsTable.userId, userId));
  res.json(
    GetMeResponse.parse({
      user: {
        id: user.id,
        name: user.name,
        phone: user.phone,
        status: user.status,
        createdAt: user.createdAt.toISOString(),
      },
      wallet: {
        lydBalance: Number(wallet.lydBalance),
        usdtBalance: Number(wallet.usdtBalance),
      },
    }),
  );
});

export default router;
