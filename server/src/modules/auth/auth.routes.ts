import { Router } from 'express';
import { z } from 'zod';
import { authenticate, requireRole } from '../../middleware/auth';
import { asyncHandler, ok } from '../../utils/http';
import * as authService from './auth.service';

export const authRouter = Router();

const miniLoginSchema = z.object({
  platform: z.enum(['weixin', 'alipay', 'toutiao']),
  code: z.string().min(1, '缺少登录 code'),
  deviceId: z.string().min(1).max(64).optional(),
});

authRouter.post(
  '/mini-login',
  asyncHandler(async (req, res) => {
    const { platform, code, deviceId } = miniLoginSchema.parse(req.body);
    ok(res, await authService.miniLogin(platform, code, deviceId));
  }),
);

const userLoginSchema = z.object({
  phone: z.string().regex(/^1\d{10}$/, '请填写正确的手机号'),
  password: z.string().min(6, '密码至少 6 位').max(32),
});

authRouter.post(
  '/user/login',
  asyncHandler(async (req, res) => {
    const { phone, password } = userLoginSchema.parse(req.body);
    ok(res, await authService.loginByPhone(phone, password));
  }),
);

const workbenchLoginSchema = z.object({
  username: z.string().min(1),
  password: z.string().min(1),
  role: z.enum(['cs', 'admin']).optional(),
});

authRouter.post(
  '/workbench/login',
  asyncHandler(async (req, res) => {
    const { username, password, role } = workbenchLoginSchema.parse(req.body);
    ok(res, await authService.workbenchLogin(username, password, role));
  }),
);

authRouter.get(
  '/me',
  authenticate,
  asyncHandler(async (req, res) => {
    ok(res, await authService.getProfile(req.auth!));
  }),
);

authRouter.delete(
  '/account',
  authenticate,
  requireRole('user'),
  asyncHandler(async (req, res) => {
    ok(res, await authService.deleteAccount(Number(req.auth!.sub)));
  }),
);
