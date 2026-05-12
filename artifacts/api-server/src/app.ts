import express, { type Express, type Request, type Response, type NextFunction } from "express";
import cors from "cors";
import session from "express-session";
import pinoHttp from "pino-http";
import router from "./routes";
import { logger } from "./lib/logger";
import { requireAdmin, requireUser } from "./lib/auth";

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
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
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

// Public paths that don't require any session
const PUBLIC_PREFIXES = ["/api/healthz", "/api/auth/", "/api/market/"];

// Gate every admin endpoint behind admin session
app.use("/api/admin", (req: Request, res: Response, next: NextFunction) => {
  requireAdmin(req, res, next);
});

// Gate non-public, non-admin /api routes behind user session
app.use("/api", (req: Request, res: Response, next: NextFunction) => {
  const fullPath = "/api" + req.path;
  if (PUBLIC_PREFIXES.some((p) => fullPath === p || fullPath.startsWith(p))) return next();
  if (fullPath.startsWith("/api/admin")) return next(); // already gated above
  requireUser(req, res, next);
});

app.use("/api", router);

export default app;
