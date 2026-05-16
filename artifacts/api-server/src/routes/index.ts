import { Router, type IRouter } from "express";
import healthRouter from "./health";
import authRouter from "./auth";
import mobileAuthRouter from "./mobileAuth";
import marketRouter from "./market";
import ordersRouter from "./orders";
import uploadsRouter from "./uploads";
import adminRouter from "./admin";
import paymentMethodsRouter from "./paymentMethods";
import feedbackRouter from "./feedback";
import telegramRouter from "./telegram";

const router: IRouter = Router();

router.use(healthRouter);
router.use(authRouter);
router.use(mobileAuthRouter);
router.use(marketRouter);
router.use(ordersRouter);
router.use(uploadsRouter);
router.use(paymentMethodsRouter);
router.use(feedbackRouter);
router.use(telegramRouter);
router.use(adminRouter);

export default router;
