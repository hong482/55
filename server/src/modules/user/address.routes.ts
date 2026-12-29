import { Router } from 'express';
import { z } from 'zod';
import { authenticate, requireRole } from '../../middleware/auth';
import { asyncHandler, ok } from '../../utils/http';
import * as addressService from './address.service';

export const addressRouter = Router();

const addressSchema = z.object({
  contactName: z.string().trim().min(1, '请填写联系人').max(32),
  contactPhone: z.string().regex(/^1[3-9]\d{9}$/, '手机号格式不正确'),
  region: z.string().trim().min(1, '请填写区域').max(128),
  detail: z.string().trim().min(1, '请填写详细地址').max(255),
  houseNo: z.string().trim().max(64).nullish(),
  lng: z.coerce.number().min(-180).max(180),
  lat: z.coerce.number().min(-90).max(90),
  tag: z.enum(['home', 'school', 'company']).default('home'),
  isDefault: z.boolean().default(false),
});

addressRouter.use(authenticate, requireRole('user'));

addressRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    ok(res, await addressService.listAddresses(Number(req.auth!.sub)));
  }),
);

addressRouter.post(
  '/',
  asyncHandler(async (req, res) => {
    const input = addressSchema.parse(req.body);
    ok(res, await addressService.createAddress(Number(req.auth!.sub), input));
  }),
);

addressRouter.put(
  '/:id',
  asyncHandler(async (req, res) => {
    const input = addressSchema.parse(req.body);
    ok(res, await addressService.updateAddress(Number(req.auth!.sub), Number(req.params.id), input));
  }),
);

addressRouter.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    await addressService.removeAddress(Number(req.auth!.sub), Number(req.params.id));
    ok(res, { id: Number(req.params.id) });
  }),
);
