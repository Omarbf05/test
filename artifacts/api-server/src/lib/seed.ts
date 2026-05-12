import { db, usersTable, walletsTable, transactionsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { ensureDemoUser } from "./currentUser";
import { getOrCreateSettings } from "./priceEngine";
import { ensureAdminUser } from "./auth";
import { logger } from "./logger";

export async function seedIfEmpty(): Promise<void> {
  await getOrCreateSettings();
  await ensureDemoUser();
  await ensureAdminUser();

  const seeds = [
    { name: "ليلى الشريف", phone: "+218910000002", lyd: "8200.0000", usdt: "145.7500" },
    { name: "خالد عبدالله", phone: "+218910000003", lyd: "23000.5000", usdt: "0.0000" },
    { name: "سامي بن عمر", phone: "+218910000004", lyd: "1500.0000", usdt: "780.2500" },
  ];

  for (const s of seeds) {
    const existing = await db.select().from(usersTable).where(eq(usersTable.phone, s.phone));
    if (existing.length > 0) continue;
    try {
      const [u] = await db
        .insert(usersTable)
        .values({ name: s.name, phone: s.phone })
        .returning();
      await db
        .insert(walletsTable)
        .values({ userId: u.id, lydBalance: s.lyd, usdtBalance: s.usdt })
        .onConflictDoNothing();
    } catch (err) {
      logger.warn({ err, phone: s.phone }, "Skipping seed user");
    }
  }

  const txCount = await db.select().from(transactionsTable);
  if (txCount.length === 0) {
    const u = await ensureDemoUser();
    const now = Date.now();
    await db.insert(transactionsTable).values([
      {
        userId: u.id,
        type: "deposit",
        status: "completed",
        amountLyd: "5000.0000",
        amountUsdt: "0",
        rate: "0",
        method: "bank_transfer",
        reference: "DEP-1001",
        createdAt: new Date(now - 5 * 86400000),
      },
      {
        userId: u.id,
        type: "buy",
        status: "completed",
        amountLyd: "2100.0000",
        amountUsdt: "300.0000",
        rate: "7.0000",
        marginLyd: "42.0000",
        createdAt: new Date(now - 3 * 86400000),
      },
      {
        userId: u.id,
        type: "sell",
        status: "completed",
        amountLyd: "1380.0000",
        amountUsdt: "200.0000",
        rate: "6.9000",
        marginLyd: "20.7000",
        createdAt: new Date(now - 2 * 86400000),
      },
      {
        userId: u.id,
        type: "withdraw",
        status: "pending",
        amountLyd: "500.0000",
        amountUsdt: "0",
        rate: "0",
        method: "bank_transfer",
        destination: "LY83 0020 0000 1234 5678",
        createdAt: new Date(now - 86400000),
      },
    ]);
  }
}
