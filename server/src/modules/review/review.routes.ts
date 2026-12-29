import { Router } from 'express';
import { z } from 'zod';
import { authenticate, requireRole } from '../../middleware/auth';
import { asyncHandler, ok } from '../../utils/http';
import * as reviewService from './review.service';

export const reviewRouter = Router();

reviewRouter.use(authenticate, requireRole('user'));

const createSchema = z.object({
  orderId: z.coerce.number().int().positive(),
  rating: z.coerce.number().int().min(1, '请选择 1–5 星').max(5, '请选择 1–5 星'),
  tags: z.array(z.enum(reviewService.REVIEW_TAGS)).max(6).default([]),
  content: z.string().trim().max(50, '评价最多 50 字').nullish(),
});

reviewRouter.post(
  '/',
  asyncHandler(async (req, res) => {
    const input = createSchema.parse(req.body);
    ok(res, await reviewService.submitReview(Number(req.auth!.sub), input));
  }),
);

reviewRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const orderId = z.coerce.number().int().positive().parse(req.query.orderId);
    ok(res, await reviewService.getReviewByOrder(Number(req.auth!.sub), orderId));
  }),
);
