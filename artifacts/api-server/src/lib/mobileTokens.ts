import crypto from "node:crypto";
import { db, mobileTokensTable, usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";

function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export async function issueMobileToken(userId: number): Promise<string> {
  const raw = crypto.randomBytes(32).toString("base64url");
  const tokenHash = hashToken(raw);
  await db.insert(mobileTokensTable).values({ userId, tokenHash });
  return raw;
}

export async function revokeMobileToken(token: string): Promise<void> {
  const tokenHash = hashToken(token);
  await db.delete(mobileTokensTable).where(eq(mobileTokensTable.tokenHash, tokenHash));
}

export async function resolveMobileToken(token: string): Promise<number | null> {
  if (!token) return null;
  const tokenHash = hashToken(token);
  const [row] = await db
    .select({ id: mobileTokensTable.id, userId: mobileTokensTable.userId, status: usersTable.status, role: usersTable.role })
    .from(mobileTokensTable)
    .innerJoin(usersTable, eq(usersTable.id, mobileTokensTable.userId))
    .where(eq(mobileTokensTable.tokenHash, tokenHash));
  if (!row) return null;
  if (row.role !== "user") return null;
  if (row.status === "frozen") return null;
  // best-effort touch; ignore errors
  void db
    .update(mobileTokensTable)
    .set({ lastUsedAt: new Date() })
    .where(eq(mobileTokensTable.id, row.id))
    .catch(() => undefined);
  return row.userId;
}
