import { Router } from 'express';
import { z } from 'zod';
import { authenticate, requireRole } from '../../middleware/auth';
import { asyncHandler, ok } from '../../utils/http';
import * as riderService from './rider.service';

export const riderRouter = Router();

riderRouter.use(authenticate, requireRole('user'));

const certSchema = z.object({
  realName: z.string().trim().min(2, '请填写真实姓名').max(32),
  phone: z.string().regex(/^1\d{10}$/, '请填写正确的手机号'),
  idCardNo: z.string().regex(/^\d{17}[\dXx]$/, '请填写正确的身份证号'),
  idCardFront: z.string().trim().min(1, '请上传身份证正面'),
  idCardBack: z.string().trim().min(1, '请上传身份证反面'),
  serviceArea: z.string().trim().min(2, '请填写常用服务区域').max(64),
});

riderRouter.post(
  '/certification',
  asyncHandler(async (req, res) => {
    const input = certSchema.parse(req.body);
    ok(res, await riderService.submitCertification(Number(req.auth!.sub), input));
  }),
);

riderRouter.get(
  '/profile',
  asyncHandler(async (req, res) => {
    ok(res, await riderService.getProfile(Number(req.auth!.sub)));
  }),
);

const switchSchema = z.object({ enabled: z.boolean() });

riderRouter.put(
  '/accept-switch',
  asyncHandler(async (req, res) => {
    const { enabled } = switchSchema.parse(req.body);
    ok(res, await riderService.setAcceptSwitch(Number(req.auth!.sub), enabled));
  }),
);

const locationSchema = z.object({
  lng: z.coerce.number().min(-180).max(180),
  lat: z.coerce.number().min(-90).max(90),
});

riderRouter.post(
  '/location',
  asyncHandler(async (req, res) => {
    const { lng, lat } = locationSchema.parse(req.body);
    ok(res, await riderService.updateLocation(Number(req.auth!.sub), lng, lat));
  }),
);

const poolSchema = z.object({
  lng: z.coerce.number().min(-180).max(180).optional(),
  lat: z.coerce.number().min(-90).max(90).optional(),
  sort: z.enum(['created', 'distance', 'income']).default('created'),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
});

riderRouter.get(
  '/orders/pool',
  asyncHandler(async (req, res) => {
    const query = poolSchema.parse(req.query);
    ok(res, await riderService.listPool(Number(req.auth!.sub), query));
  }),
);

riderRouter.get(
  '/orders/active',
  asyncHandler(async (req, res) => {
    ok(res, await riderService.listActiveOrders(Number(req.auth!.sub)));
  }),
);

riderRouter.get(
  '/orders/:id',
  asyncHandler(async (req, res) => {
    ok(res, await riderService.getRiderOrderDetail(Number(req.auth!.sub), Number(req.params.id)));
  }),
);

const grabSchema = z.object({
  lng: z.coerce.number().min(-180).max(180).optional(),
  lat: z.coerce.number().min(-90).max(90).optional(),
});

riderRouter.post(
  '/orders/:id/grab',
  asyncHandler(async (req, res) => {
    const location = grabSchema.parse(req.body ?? {});
    ok(
      res,
      await riderService.grabOrder(Number(req.auth!.sub), Number(req.params.id), location),
    );
  }),
);

riderRouter.post(
  '/orders/:id/arrive',
  asyncHandler(async (req, res) => {
    ok(res, await riderService.arrivePickup(Number(req.auth!.sub), Number(req.params.id)));
  }),
);

const pickupSchema = z.object({
  code: z.string().trim().max(32).optional(),
  photo: z.string().trim().max(255).optional(),
});

riderRouter.post(
  '/orders/:id/pickup',
  asyncHandler(async (req, res) => {
    const input = pickupSchema.parse(req.body ?? {});
    ok(res, await riderService.pickupOrder(Number(req.auth!.sub), Number(req.params.id), input));
  }),
);

const deliverSchema = z.object({
  photo: z.string().trim().min(1, '请上传送达凭证照片').max(255),
  note: z.string().trim().max(200).optional(),
});

riderRouter.post(
  '/orders/:id/deliver',
  asyncHandler(async (req, res) => {
    const input = deliverSchema.parse(req.body);
    ok(res, await riderService.deliverOrder(Number(req.auth!.sub), Number(req.params.id), input));
  }),
);

riderRouter.post(
  '/orders/:id/track',
  asyncHandler(async (req, res) => {
    const { lng, lat } = locationSchema.parse(req.body);
    ok(
      res,
      await riderService.reportTrack(Number(req.auth!.sub), Number(req.params.id), lng, lat),
    );
  }),
);

const cancelSchema = z.object({
  reason: z.enum(['vehicle', 'contact', 'item', 'other']),
});

riderRouter.post(
  '/orders/:id/cancel',
  asyncHandler(async (req, res) => {
    const { reason } = cancelSchema.parse(req.body ?? {});
    ok(
      res,
      await riderService.cancelByRider(Number(req.auth!.sub), Number(req.params.id), reason),
    );
  }),
);

const incomeSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
});

riderRouter.get(
  '/incomes',
  asyncHandler(async (req, res) => {
    const { page, pageSize } = incomeSchema.parse(req.query);
    ok(res, await riderService.listIncomes(Number(req.auth!.sub), page, pageSize));
  }),
);
