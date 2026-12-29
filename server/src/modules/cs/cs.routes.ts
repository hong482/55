import { Router } from 'express';
import { z } from 'zod';
import { authenticate, requireRole } from '../../middleware/auth';
import { asyncHandler, ok } from '../../utils/http';
import { writeWorkbenchLog } from './workbench-log.service';
import * as csService from './cs.service';
import * as compensationService from '../compensation/compensation.service';
import * as ticketService from '../ticket/ticket.service';

export const csRouter = Router();

csRouter.use(authenticate, requireRole('cs', 'admin'));

function actorOf(req: { auth?: { sub: string; role: string } }): csService.CsActor {
  return {
    accountId: Number(req.auth!.sub),
    role: req.auth!.role as 'cs' | 'admin',
  };
}

csRouter.get(
  '/todos',
  asyncHandler(async (_req, res) => {
    ok(res, await csService.getTodos());
  }),
);

const orderQuerySchema = z.object({
  orderNo: z.string().trim().max(32).optional(),
  phone: z.string().trim().max(20).optional(),
  status: z.string().trim().max(24).optional(),
  dateFrom: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  dateTo: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  timeout: z.enum(['accept', 'deliver']).optional(),
  riderCancel: z.enum(['1']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
});

csRouter.get(
  '/orders',
  asyncHandler(async (req, res) => {
    const query = orderQuerySchema.parse(req.query);
    ok(
      res,
      await csService.listOrders({
        ...query,
        riderCancel: query.riderCancel === '1',
      }),
    );
  }),
);

csRouter.get(
  '/orders/:id',
  asyncHandler(async (req, res) => {
    ok(res, await csService.getOrderDetail(Number(req.params.id)));
  }),
);

const forceCancelSchema = z.object({
  reason: z.string().trim().min(2, '请填写取消原因').max(200),
  responsibility: z.enum(['user', 'rider', 'platform']),
});

csRouter.post(
  '/orders/:id/force-cancel',
  asyncHandler(async (req, res) => {
    const input = forceCancelSchema.parse(req.body);
    ok(
      res,
      await csService.forceCancel(
        actorOf(req),
        Number(req.params.id),
        input.reason,
        input.responsibility,
      ),
    );
  }),
);

const refundSchema = z.object({
  reason: z.string().trim().min(2, '请填写退款原因').max(200),
});

csRouter.post(
  '/orders/:id/refund',
  asyncHandler(async (req, res) => {
    const { reason } = refundSchema.parse(req.body);
    ok(res, await csService.refundByCs(actorOf(req), Number(req.params.id), reason));
  }),
);

const arbitrateSchema = z.object({
  description: z.string().trim().min(10, '请至少描述 10 个字').max(500),
});

csRouter.post(
  '/orders/:id/arbitrate',
  asyncHandler(async (req, res) => {
    const { description } = arbitrateSchema.parse(req.body);
    const actor = actorOf(req);
    const ticket = await ticketService.openArbitrationByCs(
      actor.accountId,
      Number(req.params.id),
      description,
    );
    await writeWorkbenchLog({
      accountId: actor.accountId,
      role: actor.role,
      action: 'arbitrate',
      targetType: 'ticket',
      targetId: ticket.id,
      detail: { orderId: Number(req.params.id), description },
    });
    ok(res, ticket);
  }),
);

const ticketQuerySchema = z.object({
  type: z.enum(['appeal', 'complaint']).optional(),
  status: z.enum(['open', 'processing', 'resolved', 'escalated', 'active']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
});

csRouter.get(
  '/tickets',
  asyncHandler(async (req, res) => {
    ok(res, await ticketService.listTickets(ticketQuerySchema.parse(req.query)));
  }),
);

csRouter.get(
  '/tickets/:id',
  asyncHandler(async (req, res) => {
    ok(res, await ticketService.getTicketDetail(Number(req.params.id)));
  }),
);

const resolveSchema = z.object({
  result: z.enum(['refund', 'reject', 'compensation']),
  remark: z.string().trim().min(2, '请填写裁定说明').max(200),
  amountCents: z.coerce.number().int().positive().optional(),
});

csRouter.post(
  '/tickets/:id/resolve',
  asyncHandler(async (req, res) => {
    const input = resolveSchema.parse(req.body);
    const actor = actorOf(req);
    const ticket = await ticketService.resolveTicket(
      actor.accountId,
      actor.role,
      Number(req.params.id),
      input.result,
      input.remark,
      input.amountCents,
    );
    await writeWorkbenchLog({
      accountId: actor.accountId,
      role: actor.role,
      action: 'resolve_ticket',
      targetType: 'ticket',
      targetId: ticket.id,
      detail: {
        result: input.result,
        remark: input.remark,
        amountCents: input.amountCents,
        orderId: ticket.orderId,
      },
    });
    ok(res, ticket);
  }),
);

const issueCouponSchema = z.object({
  userId: z.coerce.number().int().positive().optional(),
  orderId: z.coerce.number().int().positive().optional(),
  ticketId: z.coerce.number().int().positive().optional(),
  amountCents: z.coerce.number().int().min(100, '补偿券金额至少 1 元'),
  remark: z.string().trim().min(2, '请填写发放原因').max(200),
});

csRouter.post(
  '/compensations',
  asyncHandler(async (req, res) => {
    const input = issueCouponSchema.parse(req.body);
    ok(res, await compensationService.issueCoupon(actorOf(req), input));
  }),
);
