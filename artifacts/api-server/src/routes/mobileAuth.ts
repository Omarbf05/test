import { Router, type IRouter } from "express";
import { db, usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { registerUser, verifyUser } from "../lib/auth";
import { issueMobileToken, revokeMobileToken } from "../lib/mobileTokens";

const router: IRouter = Router();

router.post("/auth/mobile/register", async (req, res): Promise<void> => {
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
  const token = await issueMobileToken(result.user.id);
  res.status(201).json({ token, user: result.user });
});

router.post("/auth/mobile/login", async (req, res): Promise<void> => {
  const body = req.body as
    | { identifier?: unknown; phone?: unknown; password?: unknown }
    | undefined;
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
  const token = await issueMobileToken(u.id);
  res.json({ token, user: u });
});

router.post("/auth/mobile/logout", async (req, res): Promise<void> => {
  const auth = req.header("authorization") ?? "";
  const m = auth.match(/^Bearer\s+(.+)$/i);
  if (m) {
    await revokeMobileToken(m[1].trim());
  }
  res.json({ ok: true });
});

router.get("/auth/mobile/me", async (req, res): Promise<void> => {
  const id = req.bearerUserId ?? req.session?.userId;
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
