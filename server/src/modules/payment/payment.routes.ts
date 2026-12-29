import { Router } from 'express';
import { z } from 'zod';
import { authenticate, requireRole } from '../../middleware/auth';
import { asyncHandler, ok } from '../../utils/http';
import * as paymentService from './payment.service';

export const paymentRouter = Router();

paymentRouter.use(authenticate, requireRole('user'));

const createSchema = z.object({
  orderId: z.coerce.number().int().positive(),
  idempotencyKey: z.string().min(8).max(64),
});

paymentRouter.post(
  '/',
  asyncHandler(async (req, res) => {
    const { orderId, idempotencyKey } = createSchema.parse(req.body);
    ok(res, await paymentService.createPayment(Number(req.auth!.sub), orderId, idempotencyKey));
  }),
);

paymentRouter.get(
  '/:paymentNo',
  asyncHandler(async (req, res) => {
    ok(res, await paymentService.getPayment(Number(req.auth!.sub), req.params.paymentNo));
  }),
);

paymentRouter.post(
  '/:paymentNo/mock-confirm',
  asyncHandler(async (req, res) => {
    ok(res, await paymentService.confirmMockPayment(Number(req.auth!.sub), req.params.paymentNo));
  }),
);
