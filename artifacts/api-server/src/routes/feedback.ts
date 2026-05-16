import { Router, type IRouter } from "express";
import { db, feedbackTable } from "@workspace/db";
import { CreateFeedbackBody } from "@workspace/api-zod";
import { getSessionUserId } from "../lib/auth";

const router: IRouter = Router();

router.post("/feedback", async (req, res): Promise<void> => {
  const parsed = CreateFeedbackBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const rating = Math.round(parsed.data.rating);
  if (!Number.isInteger(parsed.data.rating) || rating < 1 || rating > 5) {
    res.status(400).json({ error: "rating must be an integer between 1 and 5" });
    return;
  }
  const userId = getSessionUserId(req);
  const [row] = await db
    .insert(feedbackTable)
    .values({
      userId,
      rating,
      comment: parsed.data.comment ?? null,
    })
    .returning();
  res.status(201).json({
    id: row.id,
    rating: row.rating,
    comment: row.comment,
    createdAt: row.createdAt.toISOString(),
  });
});

export default router;
