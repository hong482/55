import { Op, Transaction } from 'sequelize';
import { OPS } from '../../config/ops';
import { sequelize } from '../../db';
import { Compensation, Order, Ticket, User } from '../../models';
import { ApiError } from '../../utils/ApiError';
import { generateCouponNo } from '../../utils/bizNo';
import { writeWorkbenchLog } from '../cs/workbench-log.service';

export interface CouponActor {
  accountId: number;
  role: 'cs' | 'admin';
}

export interface IssueCouponInput {
  userId?: number;
  orderId?: number;
  ticketId?: number;
  amountCents: number;
  remark?: string;
}

export type CouponViewStatus = 'unused' | 'used' | 'expired';

function effectiveStatus(coupon: Compensation): CouponViewStatus {
  if (coupon.status === 'unused' && new Date(coupon.expireAt).getTime() <= Date.now()) {
    return 'expired';
  }
  return coupon.status as CouponViewStatus;
}

export function toCouponDto(coupon: Compensation) {
  return {
    id: coupon.id,
    couponNo: coupon.couponNo,
    userId: coupon.userId,
    amountCents: coupon.amountCents,
    status: effectiveStatus(coupon),
    remark: coupon.remark,
    sourceTicketId: coupon.sourceTicketId,
    orderId: coupon.orderId,
    issuedBy: coupon.issuedBy,
    issuedRole: coupon.issuedRole,
    expireAt: coupon.expireAt,
    usedAt: coupon.usedAt,
    usedOrderId: coupon.usedOrderId,
    createdAt: coupon.createdAt,
  };
}

function dayStart(): Date {
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  return date;
}

export async function listUserCoupons(userId: number, status?: CouponViewStatus) {
  const coupons = await Compensation.findAll({
    where: { userId },
    order: [['createdAt', 'DESC']],
    limit: 200,
  });

  const all = coupons.map(toCouponDto);
  const summary = {
    unused: all.filter((item) => item.status === 'unused').length,
    used: all.filter((item) => item.status === 'used').length,
    expired: all.filter((item) => item.status === 'expired').length,
  };
  const list = status ? all.filter((item) => item.status === status) : all;

  return { list, summary, total: list.length };
}

/** 解析下单可用的补偿券，返回抵扣金额 */
export async function resolveCouponForOrder(
  userId: number,
  couponId: number,
  grossTotalCents: number,
) {
  const coupon = await Compensation.findOne({ where: { id: couponId, userId } });
  if (!coupon) throw ApiError.badRequest('补偿券不存在或不属于当前用户', 40058);
  if (coupon.status === 'used') throw ApiError.badRequest('补偿券已使用', 40059);
  if (coupon.status === 'expired' || new Date(coupon.expireAt).getTime() <= Date.now()) {
    throw ApiError.badRequest('补偿券已过期', 40060);
  }
  if (coupon.status !== 'unused') throw ApiError.badRequest('补偿券不存在或不属于当前用户', 40058);

  return {
    coupon,
    discountCents: Math.min(coupon.amountCents, grossTotalCents),
  };
}

export async function markCouponUsed(
  couponId: number,
  userId: number,
  orderId: number,
  transaction: Transaction,
) {
  const [updated] = await Compensation.update(
    {
      status: 'used',
      usedAt: new Date(),
      usedOrderId: orderId,
    },
    {
      where: {
        id: couponId,
        userId,
        status: 'unused',
        expireAt: { [Op.gt]: new Date() },
      },
      transaction,
    },
  );

  if (updated === 0) {
    throw new ApiError(409, 40905, '补偿券已被使用，请刷新重试');
  }
}

/** 订单取消或退款时返还补偿券 */
export async function releaseCouponForOrder(order: Order, transaction: Transaction) {
  if (!order.couponId) return;

  const coupon = await Compensation.findOne({
    where: { id: order.couponId },
    transaction,
    lock: transaction.LOCK.UPDATE,
  });
  if (!coupon || coupon.status !== 'used' || coupon.usedOrderId !== order.id) return;

  if (new Date(coupon.expireAt).getTime() <= Date.now()) {
    await coupon.update({ status: 'expired' }, { transaction });
    return;
  }

  await coupon.update(
    { status: 'unused', usedAt: null, usedOrderId: null },
    { transaction },
  );
}

async function resolveCouponTarget(input: IssueCouponInput) {
  if (input.ticketId) {
    const ticket = await Ticket.findByPk(input.ticketId);
    if (!ticket) throw ApiError.badRequest('补偿券不存在或不属于当前用户', 40058);
    return { userId: ticket.userId, orderId: ticket.orderId };
  }
  if (input.orderId) {
    const order = await Order.findByPk(input.orderId);
    if (!order) throw ApiError.badRequest('订单不存在', 40004);
    return { userId: order.userId, orderId: order.id };
  }
  if (input.userId) {
    const user = await User.findByPk(input.userId);
    if (!user) throw ApiError.badRequest('用户不存在', 40058);
    return { userId: user.id, orderId: null };
  }
  throw ApiError.badRequest('请选择发放对象', 40058);
}

export async function issueCoupon(
  actor: CouponActor,
  input: IssueCouponInput,
  outerTransaction?: Transaction,
) {
  const target = await resolveCouponTarget(input);

  if (!Number.isInteger(input.amountCents) || input.amountCents < OPS.couponMinAmountCents) {
    throw ApiError.badRequest('补偿券金额至少 1 元', 40062);
  }

  const singleLimit =
    actor.role === 'admin' ? OPS.adminCouponSingleLimitCents : OPS.csCouponSingleLimitCents;
  if (input.amountCents > singleLimit) {
    throw ApiError.badRequest(
      `单次发放金额不能超过 ${(singleLimit / 100).toFixed(0)} 元`,
      40062,
    );
  }

  const run = async (transaction: Transaction) => {
    if (actor.role === 'cs') {
      const issuedToday = Number(
        (await Compensation.sum('amountCents', {
          where: {
            issuedBy: actor.accountId,
            issuedRole: 'cs',
            createdAt: { [Op.gte]: dayStart() },
          },
          transaction,
        })) || 0,
      );
      if (issuedToday + input.amountCents > OPS.csCouponDailyLimitCents) {
        throw ApiError.badRequest('当日补偿券发放额度已用完', 40063);
      }
    }

    const expireAt = new Date(Date.now() + OPS.couponValidDays * 24 * 60 * 60 * 1000);
    const coupon = await Compensation.create(
      {
        couponNo: generateCouponNo(),
        userId: target.userId,
        amountCents: input.amountCents,
        sourceTicketId: input.ticketId ?? null,
        orderId: target.orderId,
        issuedBy: actor.accountId,
        issuedRole: actor.role,
        remark: input.remark?.trim() || null,
        status: 'unused',
        expireAt,
        usedAt: null,
        usedOrderId: null,
      },
      { transaction },
    );

    await writeWorkbenchLog(
      {
        accountId: actor.accountId,
        role: actor.role,
        action: 'issue_coupon',
        targetType: 'user',
        targetId: target.userId,
        detail: {
          couponNo: coupon.couponNo,
          amountCents: coupon.amountCents,
          remark: coupon.remark,
        },
      },
      transaction,
    );

    return coupon;
  };

  const coupon = outerTransaction
    ? await run(outerTransaction)
    : await sequelize.transaction(run);

  return toCouponDto(coupon);
}

/** 每日过期任务 */
export async function expireCoupons(): Promise<number> {
  const [updated] = await Compensation.update(
    { status: 'expired' },
    {
      where: {
        status: 'unused',
        expireAt: { [Op.lt]: new Date() },
      },
    },
  );
  return updated;
}
