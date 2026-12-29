import { Router } from 'express';
import { z } from 'zod';
import { authenticate, requireRole } from '../../middleware/auth';
import { asyncHandler, ok } from '../../utils/http';
import * as compensationService from './compensation.service';

export const compensationRouter = Router();

compensationRouter.use(authenticate, requireRole('user'));

const listSchema = z.object({
  status: z.enum(['unused', 'used', 'expired']).optional(),
});

compensationRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const { status } = listSchema.parse(req.query);
    ok(res, await compensationService.listUserCoupons(Number(req.auth!.sub), status));
  }),
);
