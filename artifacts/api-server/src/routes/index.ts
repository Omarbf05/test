import { Router, type IRouter } from "express";
import healthRouter from "./health";
import accountRouter from "./account";
import marketRouter from "./market";
import tradeRouter from "./trade";
import transactionsRouter from "./transactions";
import dashboardRouter from "./dashboard";
import adminRouter from "./admin";

const router: IRouter = Router();

router.use(healthRouter);
router.use(accountRouter);
router.use(marketRouter);
router.use(tradeRouter);
router.use(transactionsRouter);
router.use(dashboardRouter);
router.use(adminRouter);

export default router;
