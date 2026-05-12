import type { Request, Response, NextFunction } from "express";
import bcrypt from "bcryptjs";
import { db, usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { logger } from "./logger";

declare module "express-session" {
  interface SessionData {
    adminUserId?: number;
  }
}

const ADMIN_EMAIL = "omarbenfaraj2000@gmail.com";
const ADMIN_PASSWORD = "Omarbenfaraj2005@";
const ADMIN_NAME = "Omar Ben Faraj";

let ensured = false;
export async function ensureAdminUser(): Promise<void> {
  if (ensured) return;
  const [existing] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.phone, ADMIN_EMAIL));
  const hash = await bcrypt.hash(ADMIN_PASSWORD, 10);
  if (existing) {
    await db
      .update(usersTable)
      .set({ role: "admin", passwordHash: hash, name: ADMIN_NAME })
      .where(eq(usersTable.id, existing.id));
  } else {
    await db
      .insert(usersTable)
      .values({ name: ADMIN_NAME, phone: ADMIN_EMAIL, passwordHash: hash, role: "admin" });
  }
  ensured = true;
  logger.info({ email: ADMIN_EMAIL }, "Admin user ensured");
}

export async function verifyAdmin(email: string, password: string): Promise<{ id: number; name: string; email: string } | null> {
  const [u] = await db.select().from(usersTable).where(eq(usersTable.phone, email));
  if (!u || u.role !== "admin") return null;
  const ok = u.passwordHash ? await bcrypt.compare(password, u.passwordHash) : false;
  if (!ok) return null;
  return { id: u.id, name: u.name, email: u.phone };
}

export function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  const id = req.session?.adminUserId;
  if (!id) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  next();
}
