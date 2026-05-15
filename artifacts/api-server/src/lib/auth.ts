import type { Request, Response, NextFunction } from "express";
import bcrypt from "bcryptjs";
import { db, usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { logger } from "./logger";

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

declare global {
  namespace Express {
    interface Request {
      /**
       * Set by the bearer-token middleware when a mobile client authenticates
       * with `Authorization: Bearer <token>`. This is intentionally separate
       * from `req.session.userId` so the cookie session is never mutated by
       * bearer auth (no fixation risk, no surviving session after logout).
       */
      bearerUserId?: number;
    }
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
    if (existing.role !== "admin") {
      await db.update(usersTable).set({ role: "admin" }).where(eq(usersTable.id, existing.id));
      logger.info({ email: ADMIN_EMAIL }, "Promoted existing user to admin");
    }
    return;
  }

  if (!BOOTSTRAP_ADMIN_PASSWORD) {
    logger.warn(
      { email: ADMIN_EMAIL },
      "No BOOTSTRAP_ADMIN_PASSWORD env var; skipping initial admin creation.",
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

export async function verifyAdmin(
  email: string,
  password: string,
): Promise<{ id: number; name: string; email: string } | null> {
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
  email: string | null;
  status: "active" | "frozen";
};

// Lightweight email validator — full RFC compliance is overkill; just enough
// to reject obvious garbage. The DB has the unique constraint as a backstop.
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
function normalizeEmail(raw: string): string | null {
  const e = raw.trim().toLowerCase();
  return EMAIL_RE.test(e) ? e : null;
}

export async function registerUser(input: {
  name: string;
  phone: string;
  email: string;
  password: string;
}): Promise<{ user: PublicUser } | { error: string }> {
  const phone = normalizePhone(input.phone);
  if (!phone) return { error: "رقم الهاتف غير صحيح. مثال: 0911234567" };
  const email = normalizeEmail(input.email);
  if (!email) return { error: "البريد الإلكتروني غير صحيح" };
  const name = input.name.trim();
  if (name.length < 2) return { error: "الاسم قصير جداً" };
  if (input.password.length < 8) return { error: "كلمة السر يجب أن تكون 8 خانات على الأقل" };

  const [phoneTaken] = await db.select().from(usersTable).where(eq(usersTable.phone, phone));
  if (phoneTaken) return { error: "رقم الهاتف مسجّل مسبقاً" };
  const [emailTaken] = await db.select().from(usersTable).where(eq(usersTable.email, email));
  if (emailTaken) return { error: "البريد الإلكتروني مسجّل مسبقاً" };

  const hash = await bcrypt.hash(input.password, 10);
  // The pre-checks above are a UX courtesy. Two concurrent registrations can
  // still race past them, so we also catch the DB unique-violation (Postgres
  // 23505) here and map it back to a deterministic 400.
  let created: typeof usersTable.$inferSelect;
  try {
    [created] = await db
      .insert(usersTable)
      .values({ name, phone, email, passwordHash: hash, role: "user", status: "active" })
      .returning();
  } catch (err) {
    const e = err as { code?: string; constraint_name?: string; constraint?: string };
    if (e?.code === "23505") {
      const c = e.constraint_name ?? e.constraint ?? "";
      if (c.includes("email")) return { error: "البريد الإلكتروني مسجّل مسبقاً" };
      if (c.includes("phone")) return { error: "رقم الهاتف مسجّل مسبقاً" };
      return { error: "الحساب مسجّل مسبقاً" };
    }
    throw err;
  }

  return {
    user: {
      id: created.id,
      name: created.name,
      phone: created.phone,
      email: created.email,
      status: created.status,
    },
  };
}

// Accepts a phone (any of our supported formats) or an email address. Returns
// null if neither resolves to an active user with a matching password.
export async function verifyUser(
  identifierRaw: string,
  password: string,
): Promise<PublicUser | null> {
  const identifier = identifierRaw.trim();
  let user: typeof usersTable.$inferSelect | undefined;
  if (identifier.includes("@")) {
    const email = normalizeEmail(identifier);
    if (!email) return null;
    [user] = await db.select().from(usersTable).where(eq(usersTable.email, email));
  } else {
    const phone = normalizePhone(identifier);
    if (!phone) return null;
    [user] = await db.select().from(usersTable).where(eq(usersTable.phone, phone));
  }
  if (!user || user.role !== "user") return null;
  if (user.status === "frozen") return null;
  const ok = user.passwordHash ? await bcrypt.compare(password, user.passwordHash) : false;
  if (!ok) return null;
  return {
    id: user.id,
    name: user.name,
    phone: user.phone,
    email: user.email,
    status: user.status,
  };
}

export function requireUser(req: Request, res: Response, next: NextFunction): void {
  const id = req.session?.userId ?? req.bearerUserId;
  if (!id) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  next();
}

export function getSessionUserId(req: Request): number {
  const id = req.session?.userId ?? req.bearerUserId;
  if (!id) throw new Error("Missing session userId; route must be behind requireUser");
  return id;
}

export function getSessionAdminId(req: Request): number {
  const id = req.session?.adminUserId;
  if (!id) throw new Error("Missing session adminUserId; route must be behind requireAdmin");
  return id;
}
