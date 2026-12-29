import { Router } from 'express';
import { z } from 'zod';
import { authenticate, requireRole } from '../../middleware/auth';
import { asyncHandler, ok } from '../../utils/http';
import * as orderService from './order.service';
import * as ticketService from '../ticket/ticket.service';

export const orderRouter = Router();

const baseSchema = z.object({
  pickupAddressId: z.coerce.number().int().positive(),
  deliveryAddressId: z.coerce.number().int().positive(),
  weightKg: z.coerce.number().gt(0).max(20, '物品超过 20kg，请联系客服'),
  pickupAt: z.string().min(1, '请选择期望取件时间'),
  couponId: z.coerce.number().int().positive().optional(),
});

const createSchema = baseSchema.extend({
  itemType: z.enum(['document', 'food', 'grocery', 'flower', 'other']),
  remark: z.string().max(100, '备注最多 100 字').nullish(),
});

function parsePickupAt(value: string): Date {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw z.ZodError.create([
      { code: 'custom', path: ['pickupAt'], message: '期望取件时间格式不正确' },
    ]);
  }
  return date;
}

orderRouter.use(authenticate, requireRole('user'));

orderRouter.post(
  '/quote',
  asyncHandler(async (req, res) => {
    const input = baseSchema.parse(req.body);
    ok(
      res,
      await orderService.quoteOrder(Number(req.auth!.sub), {
        ...input,
        pickupAt: parsePickupAt(input.pickupAt),
      }),
    );
  }),
);

orderRouter.post(
  '/',
  asyncHandler(async (req, res) => {
    const input = createSchema.parse(req.body);
    ok(
      res,
      await orderService.createOrder(Number(req.auth!.sub), {
        ...input,
        pickupAt: parsePickupAt(input.pickupAt),
      }),
    );
  }),
);

const listSchema = z.object({
  status: z.string().max(24).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
});

orderRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const query = listSchema.parse(req.query);
    ok(res, await orderService.listOrders(Number(req.auth!.sub), query));
  }),
);

orderRouter.get(
  '/:id',
  asyncHandler(async (req, res) => {
    ok(res, await orderService.getOrderDetail(Number(req.auth!.sub), Number(req.params.id)));
  }),
);

const cancelSchema = z.object({
  reason: z.string().trim().max(100).optional(),
});

orderRouter.post(
  '/:id/cancel',
  asyncHandler(async (req, res) => {
    const { reason } = cancelSchema.parse(req.body ?? {});
    ok(res, await orderService.cancelOrder(Number(req.auth!.sub), Number(req.params.id), reason));
  }),
);

orderRouter.post(
  '/:id/confirm',
  asyncHandler(async (req, res) => {
    ok(res, await orderService.confirmOrder(Number(req.auth!.sub), Number(req.params.id)));
  }),
);

orderRouter.get(
  '/:id/track',
  asyncHandler(async (req, res) => {
    ok(res, await orderService.getOrderTrack(Number(req.auth!.sub), Number(req.params.id)));
  }),
);

const appealSchema = z.object({
  type: z.enum(ticketService.APPEAL_TYPES),
  description: z.string().trim().min(10, '请至少描述 10 个字').max(500, '描述最多 500 字'),
  images: z.array(z.string().max(255)).max(3, '最多上传 3 张图片').default([]),
});

orderRouter.post(
  '/:id/appeal',
  asyncHandler(async (req, res) => {
    const input = appealSchema.parse(req.body);
    ok(
      res,
      await ticketService.createAppeal(Number(req.auth!.sub), Number(req.params.id), input),
    );
  }),
);
