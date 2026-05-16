import express, { type Express, type Request, type Response, type NextFunction } from "express";
import cors from "cors";
import session from "express-session";
import pinoHttp from "pino-http";
import router from "./routes";
import { logger } from "./lib/logger";
import { requireAdmin, requireUser } from "./lib/auth";
import { resolveMobileToken } from "./lib/mobileTokens";

const app: Express = express();

app.use(
  pinoHttp({
    logger,
    serializers: {
      req(req) {
        return {
          id: req.id,
          method: req.method,
          url: req.url?.split("?")[0],
        };
      },
      res(res) {
        return {
          statusCode: res.statusCode,
        };
      },
    },
  }),
);
app.use(cors({ origin: true, credentials: true }));
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true, limit: "10mb" }));
app.set("trust proxy", 1);
app.use(
  session({
    name: "dinarx.sid",
    secret: process.env["SESSION_SECRET"] ?? "dinarx-dev-secret",
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      sameSite: "lax",
      secure: false,
      maxAge: 7 * 24 * 60 * 60 * 1000,
    },
  }),
);

// Mobile bearer-token authentication. Stateless: resolves the token to a user
// id and attaches it to req.bearerUserId WITHOUT mutating req.session. This
// avoids creating a persistent cookie session for API clients (no fixation
// surface, no session left dangling after /auth/mobile/logout). requireUser
// recognises both req.session.userId (web) and req.bearerUserId (mobile).
app.use(async (req: Request, _res: Response, next: NextFunction) => {
  if (req.session?.userId || req.session?.adminUserId) return next();
  const auth = req.header("authorization");
  if (!auth) return next();
  const m = auth.match(/^Bearer\s+(.+)$/i);
  if (!m) return next();
  try {
    const userId = await resolveMobileToken(m[1].trim());
    if (userId) {
      req.bearerUserId = userId;
    }
  } catch (err) {
    logger.warn({ err }, "Failed to resolve mobile token");
  }
  next();
});

// Public paths that don't require any session
const PUBLIC_PREFIXES = ["/api/healthz", "/api/auth/", "/api/market/", "/api/telegram/"];

// /api/uploads/:id binary serving needs either user OR admin session.
// Treat /api/uploads as semi-public here and check inside the route by allowing both.

// Gate every admin endpoint behind admin session
app.use("/api/admin", (req: Request, res: Response, next: NextFunction) => {
  requireAdmin(req, res, next);
});

// Gate non-public, non-admin /api routes behind user session.
// Uploads accept either a user OR an admin session.
app.use("/api", (req: Request, res: Response, next: NextFunction) => {
  const fullPath = "/api" + req.path;
  if (PUBLIC_PREFIXES.some((p) => fullPath === p || fullPath.startsWith(p))) return next();
  if (fullPath.startsWith("/api/admin")) return next(); // already gated above
  if (fullPath.startsWith("/api/uploads")) {
    if (req.session?.userId || req.session?.adminUserId || req.bearerUserId) return next();
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  requireUser(req, res, next);
});

app.use("/api", router);

export default app;
