import { Router } from 'express';
import { z } from 'zod';
import { authenticate, requireRole } from '../../middleware/auth';
import { asyncHandler, ok } from '../../utils/http';
import * as adminService from './admin.service';
import * as dashboardService from './dashboard.service';
import * as pricingAdminService from './pricing.admin.service';
import * as riderAdminService from './rider.admin.service';

export const adminRouter = Router();

adminRouter.use(authenticate, requireRole('admin'));

adminRouter.get(
  '/riders/pending',
  asyncHandler(async (_req, res) => {
    ok(res, await adminService.listPendingCertifications());
  }),
);

const reviewSchema = z.object({
  approved: z.boolean(),
  rejectReason: z.string().trim().max(200).optional(),
});

adminRouter.post(
  '/riders/:id/review',
  asyncHandler(async (req, res) => {
    const { approved, rejectReason } = reviewSchema.parse(req.body);
    ok(
      res,
      await adminService.reviewCertification(
        Number(req.auth!.sub),
        Number(req.params.id),
        approved,
        rejectReason,
      ),
    );
  }),
);

const weightRuleSchema = z
  .object({
    maxKg: z.number().optional(),
    feeCents: z.number().optional(),
    overKg: z.number().optional(),
    stepKg: z.number().optional(),
    stepFeeCents: z.number().optional(),
  })
  .strict();

const pricingVersionSchema = z.object({
  cityCode: z.string().trim().max(16).optional(),
  basePriceCents: z.number(),
  baseDistanceM: z.number(),
  perKmCents: z.number(),
  roadFactor: z.number(),
  weightRules: z.array(weightRuleSchema).min(1),
  nightFeeCents: z.number(),
  nightStart: z.string(),
  nightEnd: z.string(),
  maxAmountCents: z.number(),
  serviceRadiusM: z.number(),
  grabRadiusM: z.number(),
  platformFeeRate: z.number(),
  minRating: z.number(),
  changeReason: z.string(),
});

adminRouter.get(
  '/pricing-configs',
  asyncHandler(async (_req, res) => {
    ok(res, await pricingAdminService.listPricingVersions());
  }),
);

adminRouter.post(
  '/pricing-configs',
  asyncHandler(async (req, res) => {
    const input = pricingVersionSchema.parse(req.body);
    ok(res, await pricingAdminService.createPricingVersion(Number(req.auth!.sub), input));
  }),
);

const dashboardQuerySchema = z.object({
  date: z.string().optional(),
});

adminRouter.get(
  '/dashboard',
  asyncHandler(async (req, res) => {
    const { date } = dashboardQuerySchema.parse(req.query);
    ok(res, await dashboardService.getDashboard(date));
  }),
);

const riderQuerySchema = z.object({
  keyword: z.string().trim().max(32).optional(),
  status: z.enum(['all', 'approved', 'pending', 'banned']).default('all'),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
});

adminRouter.get(
  '/riders',
  asyncHandler(async (req, res) => {
    ok(res, await riderAdminService.listRiders(riderQuerySchema.parse(req.query)));
  }),
);

adminRouter.get(
  '/riders/:id',
  asyncHandler(async (req, res) => {
    ok(res, await riderAdminService.getRiderDetail(Number(req.params.id)));
  }),
);

const penaltySchema = z.object({
  action: z.enum(['warning', 'ban', 'unban', 'deduct']),
  reason: z.string().trim().min(5, '请填写 5–200 字的处罚原因').max(200),
  days: z.coerce.number().int().min(1).max(30).optional(),
  amountCents: z.coerce.number().int().min(1).max(100000).optional(),
});

adminRouter.post(
  '/riders/:id/penalties',
  asyncHandler(async (req, res) => {
    const input = penaltySchema.parse(req.body);
    ok(
      res,
      await riderAdminService.penalizeRider(Number(req.auth!.sub), Number(req.params.id), input),
    );
  }),
);
