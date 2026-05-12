import type { Request, Response, NextFunction } from "express";
import bcrypt from "bcryptjs";
import { db, usersTable, walletsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { logger } from "./logger";

// Promise wrappers for express-session callbacks
function regenerateSession(req: Request): Promise<void> {
  return new Promise((resolve, reject) => {
    if (!req.session) return resolve();
    req.session.regenerate((err) => (err ? reject(err) : resolve()));
  });
}
function saveSession(req: Request): Promise<void> {
  return new Promise((resolve, reject) => {
    if (!req.session) return resolve();
    req.session.save((err) => (err ? reject(err) : resolve()));
  });
}
function destroySession(req: Request): Promise<void> {
  return new Promise((resolve, reject) => {
    if (!req.session) return resolve();
    req.session.destroy((err) => (err ? reject(err) : resolve()));
  });
}

export async function loginAs(
  req: Request,
  field: "userId" | "adminUserId",
  id: number,
): Promise<void> {
  await regenerateSession(req);
  if (req.session) req.session[field] = id;
  await saveSession(req);
}

export async function fullLogout(req: Request): Promise<void> {
  await destroySession(req);
}

declare module "express-session" {
  interface SessionData {
    adminUserId?: number;
    userId?: number;
  }
}

const ADMIN_EMAIL = process.env["ADMIN_EMAIL"] ?? "omarbenfaraj2000@gmail.com";
const ADMIN_NAME = process.env["ADMIN_NAME"] ?? "Omar Ben Faraj";
const BOOTSTRAP_ADMIN_PASSWORD = process.env["BOOTSTRAP_ADMIN_PASSWORD"] ?? "";

let ensured = false;
export async function ensureAdminUser(): Promise<void> {
  if (ensured) return;
  ensured = true;
  const [existing] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.phone, ADMIN_EMAIL));

  if (existing) {
    // Never overwrite an existing admin password on boot; that would let anyone
    // who reads this source code take over the account. Only ensure the role
    // flag is set in case of manual DB tampering.
    if (existing.role !== "admin") {
      await db.update(usersTable).set({ role: "admin" }).where(eq(usersTable.id, existing.id));
      logger.info({ email: ADMIN_EMAIL }, "Promoted existing user to admin");
    }
    return;
  }

  if (!BOOTSTRAP_ADMIN_PASSWORD) {
    logger.warn(
      { email: ADMIN_EMAIL },
      "No BOOTSTRAP_ADMIN_PASSWORD env var; skipping initial admin creation. Set it once to seed the admin, then unset it.",
    );
    return;
  }

  const hash = await bcrypt.hash(BOOTSTRAP_ADMIN_PASSWORD, 10);
  await db.insert(usersTable).values({
    name: ADMIN_NAME,
    phone: ADMIN_EMAIL,
    passwordHash: hash,
    role: "admin",
  });
  logger.info({ email: ADMIN_EMAIL }, "Admin user created from BOOTSTRAP_ADMIN_PASSWORD");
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

// ---------------- End-user auth ----------------

const PHONE_RE = /^\+218(91|92|93|94)\d{7}$/;

export function normalizePhone(raw: string): string | null {
  const trimmed = raw.trim();
  const digits = trimmed.replace(/[^\d+]/g, "");
  let normalized = digits;
  if (normalized.startsWith("00")) normalized = "+" + normalized.substring(2);
  if (normalized.startsWith("218")) normalized = "+" + normalized;
  if (normalized.startsWith("0")) normalized = "+218" + normalized.substring(1);
  if (/^9\d{8}$/.test(normalized)) normalized = "+218" + normalized;
  if (!normalized.startsWith("+")) normalized = "+" + normalized;
  return PHONE_RE.test(normalized) ? normalized : null;
}

export type PublicUser = {
  id: number;
  name: string;
  phone: string;
  status: "active" | "frozen";
};

export async function registerUser(input: {
  name: string;
  phone: string;
  password: string;
}): Promise<{ user: PublicUser } | { error: string }> {
  const phone = normalizePhone(input.phone);
  if (!phone) return { error: "رقم الهاتف غير صحيح. مثال: 0911234567" };
  const name = input.name.trim();
  if (name.length < 2) return { error: "الاسم قصير جداً" };
  if (input.password.length < 8) return { error: "كلمة السر يجب أن تكون 8 خانات على الأقل" };

  const [existing] = await db.select().from(usersTable).where(eq(usersTable.phone, phone));
  if (existing) return { error: "رقم الهاتف مسجّل مسبقاً" };

  const hash = await bcrypt.hash(input.password, 10);
  const created = await db.transaction(async (trx) => {
    const [u] = await trx
      .insert(usersTable)
      .values({ name, phone, passwordHash: hash, role: "user", status: "active" })
      .returning();
    await trx
      .insert(walletsTable)
      .values({ userId: u.id, lydBalance: "0", usdtBalance: "0" })
      .onConflictDoNothing();
    return u;
  });

  return {
    user: { id: created.id, name: created.name, phone: created.phone, status: created.status },
  };
}

export async function ensureWallet(userId: number): Promise<void> {
  await db
    .insert(walletsTable)
    .values({ userId, lydBalance: "0", usdtBalance: "0" })
    .onConflictDoNothing();
}

export async function verifyUser(phoneRaw: string, password: string): Promise<PublicUser | null> {
  const phone = normalizePhone(phoneRaw);
  if (!phone) return null;
  const [u] = await db.select().from(usersTable).where(eq(usersTable.phone, phone));
  if (!u || u.role !== "user") return null;
  if (u.status === "frozen") return null;
  const ok = u.passwordHash ? await bcrypt.compare(password, u.passwordHash) : false;
  if (!ok) return null;
  return { id: u.id, name: u.name, phone: u.phone, status: u.status };
}

export function requireUser(req: Request, res: Response, next: NextFunction): void {
  const id = req.session?.userId;
  if (!id) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  next();
}

export function getSessionUserId(req: Request): number {
  const id = req.session?.userId;
  if (!id) throw new Error("Missing session userId; route must be behind requireUser");
  return id;
}
