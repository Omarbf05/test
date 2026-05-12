import { db, usersTable, walletsTable } from "@workspace/db";
import { eq } from "drizzle-orm";

const DEMO_PHONE = "+218910000001";

export async function ensureDemoUser(): Promise<{ id: number; name: string; phone: string }> {
  const [existing] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.phone, DEMO_PHONE));
  if (existing) return existing;
  const [created] = await db
    .insert(usersTable)
    .values({ name: "أحمد المهدي", phone: DEMO_PHONE, role: "user" })
    .returning();
  await db
    .insert(walletsTable)
    .values({ userId: created.id, lydBalance: "12500.0000", usdtBalance: "320.5000" })
    .onConflictDoNothing();
  return created;
}

export async function getCurrentUserId(): Promise<number> {
  const u = await ensureDemoUser();
  return u.id;
}
