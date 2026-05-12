import { Router, type IRouter } from "express";
import { db, usersTable, walletsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { GetMeResponse } from "@workspace/api-zod";
import { ensureDemoUser } from "../lib/currentUser";

const router: IRouter = Router();

router.get("/me", async (_req, res): Promise<void> => {
  const u = await ensureDemoUser();
  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, u.id));
  const [wallet] = await db.select().from(walletsTable).where(eq(walletsTable.userId, u.id));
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
