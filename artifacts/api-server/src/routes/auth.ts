import { Router, type IRouter } from "express";
import { db, usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { verifyAdmin, registerUser, verifyUser, loginAs, fullLogout } from "../lib/auth";

const router: IRouter = Router();

// ---------------- Admin ----------------

router.post("/auth/admin/login", async (req, res): Promise<void> => {
  const body = req.body as { email?: unknown; password?: unknown } | undefined;
  const email = typeof body?.email === "string" ? body.email.trim() : "";
  const password = typeof body?.password === "string" ? body.password : "";
  if (!email || !password) {
    res.status(400).json({ error: "بيانات غير صحيحة" });
    return;
  }
  const u = await verifyAdmin(email, password);
  if (!u) {
    res.status(401).json({ error: "البريد أو كلمة السر غير صحيحة" });
    return;
  }
  await loginAs(req, "adminUserId", u.id);
  res.json({ id: u.id, name: u.name, email: u.email });
});

router.post("/auth/admin/logout", async (req, res): Promise<void> => {
  await fullLogout(req);
  res.clearCookie("dinarx.sid");
  res.json({ ok: true });
});

router.get("/auth/admin/me", async (req, res): Promise<void> => {
  const id = req.session?.adminUserId;
  if (!id) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  const [u] = await db.select().from(usersTable).where(eq(usersTable.id, id));
  if (!u || u.role !== "admin") {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  res.json({ id: u.id, name: u.name, email: u.phone });
});

// ---------------- End-user ----------------

router.post("/auth/register", async (req, res): Promise<void> => {
  const body = req.body as
    | { name?: unknown; phone?: unknown; email?: unknown; password?: unknown }
    | undefined;
  const name = typeof body?.name === "string" ? body.name : "";
  const phone = typeof body?.phone === "string" ? body.phone : "";
  const email = typeof body?.email === "string" ? body.email : "";
  const password = typeof body?.password === "string" ? body.password : "";

  const result = await registerUser({ name, phone, email, password });
  if ("error" in result) {
    res.status(400).json({ error: result.error });
    return;
  }
  await loginAs(req, "userId", result.user.id);
  res.status(201).json(result.user);
});

router.post("/auth/login", async (req, res): Promise<void> => {
  const body = req.body as
    | { identifier?: unknown; phone?: unknown; password?: unknown }
    | undefined;
  // Accept either {identifier} (new) or {phone} (legacy) for back-compat.
  const identifier =
    typeof body?.identifier === "string"
      ? body.identifier
      : typeof body?.phone === "string"
        ? body.phone
        : "";
  const password = typeof body?.password === "string" ? body.password : "";
  if (!identifier || !password) {
    res.status(400).json({ error: "بيانات غير صحيحة" });
    return;
  }
  const u = await verifyUser(identifier, password);
  if (!u) {
    res.status(401).json({ error: "بيانات الدخول غير صحيحة" });
    return;
  }
  await loginAs(req, "userId", u.id);
  res.json(u);
});

router.post("/auth/logout", async (req, res): Promise<void> => {
  await fullLogout(req);
  res.clearCookie("dinarx.sid");
  res.json({ ok: true });
});

router.get("/auth/me", async (req, res): Promise<void> => {
  const id = req.session?.userId;
  if (!id) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  const [u] = await db.select().from(usersTable).where(eq(usersTable.id, id));
  if (!u || u.role !== "user") {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  res.json({ id: u.id, name: u.name, phone: u.phone, email: u.email, status: u.status });
});

export default router;
