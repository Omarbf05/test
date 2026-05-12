import { Router, type IRouter } from "express";
import { db, usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { verifyAdmin } from "../lib/auth";

const router: IRouter = Router();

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
  if (req.session) req.session.adminUserId = u.id;
  res.json({ id: u.id, name: u.name, email: u.email });
});

router.post("/auth/admin/logout", async (req, res): Promise<void> => {
  if (req.session) {
    req.session.destroy(() => {
      res.clearCookie("dinarx.sid");
      res.json({ ok: true });
    });
    return;
  }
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

export default router;
