import { Op, Transaction } from 'sequelize';
import { sequelize } from '../../db';
import { Order, OrderStatusLog, Payment, Refund, RiderIncome, RiderViolation } from '../../models';
import { ApiError } from '../../utils/ApiError';
import { generateRefundNo } from '../../utils/bizNo';
import { releaseCouponForOrder } from '../compensation/compensation.service';
import { OrderStatus } from '../order/order-status';

const REFUNDABLE_STATUSES: string[] = [
  OrderStatus.PENDING_ACCEPT,
  OrderStatus.ACCEPTED,
  OrderStatus.PICKED_UP,
  OrderStatus.DELIVERED,
  OrderStatus.COMPLETED,
  OrderStatus.ARBITRATING,
  OrderStatus.REFUND_FAILED,
];

export interface RefundActor {
  operatorType: 'user' | 'cs' | 'admin' | 'system';
  operatorId: number | null;
  reason: string;
  responsibility: string | null;
}

export function toRefundDto(refund: Refund) {
  return {
    id: refund.id,
    refundNo: refund.refundNo,
    orderId: refund.orderId,
    amountCents: refund.amountCents,
    reason: refund.reason,
    responsibility: refund.responsibility,
    status: refund.status,
    refundedAt: refund.refundedAt,
  };
}

/**
 * 整单全额退款。同一事务内写退款单、订单终态与状态流水。
 * order_id 唯一索引兜底，重复退款返回 40053。
 */
export async function refundOrder(
  orderId: number,
  actor: RefundActor,
  outerTransaction?: Transaction,
): Promise<{ refund: Refund; order: Order }> {
  const run = async (transaction: Transaction) => {
    const order = await Order.findByPk(orderId, { transaction, lock: transaction.LOCK.UPDATE });
    if (!order) throw ApiError.notFound('订单不存在');

    if (order.status === OrderStatus.REFUNDED) {
      throw ApiError.badRequest('该订单已退款', 40053);
    }
    if (!REFUNDABLE_STATUSES.includes(order.status)) {
      throw ApiError.badRequest('当前订单状态不可退款', 40048);
    }

    const existing = await Refund.findOne({ where: { orderId: order.id }, transaction });
    if (existing) {
      throw ApiError.badRequest('该订单已退款', 40053);
    }

    const payment = await Payment.findOne({
      where: { orderId: order.id, status: 'paid' },
      transaction,
    });
    if (!payment) {
      throw ApiError.badRequest('该订单无成功支付记录，无法退款', 40052);
    }

    const refundedAt = new Date();
    let refund: Refund;
    try {
      refund = await Refund.create(
        {
          refundNo: generateRefundNo(),
          orderId: order.id,
          paymentId: payment.id,
          userId: order.userId,
          amountCents: order.totalCents,
          reason: actor.reason,
          responsibility: actor.responsibility,
          status: 'success',
          operatorType: actor.operatorType,
          operatorId: actor.operatorId,
          refundedAt,
        },
        { transaction },
      );
    } catch (err) {
      if ((err as { name?: string }).name === 'SequelizeUniqueConstraintError') {
        throw new ApiError(409, 40904, '订单状态已变化，请刷新后重试');
      }
      throw err;
    }

    const fromStatus = order.status;

    await order.update(
      {
        status: OrderStatus.REFUNDED,
        cancelBy: actor.operatorType,
        cancelReason: actor.reason,
        version: order.version + 1,
      },
      { transaction },
    );

    // 已完成订单的收益随退款冲正
    await RiderIncome.update(
      { status: 'revoked' },
      { where: { orderId: order.id, status: { [Op.ne]: 'revoked' } }, transaction },
    );

    await releaseCouponForOrder(order, transaction);

    // 用户取消已接单未取件订单，骑士记一次违规
    if (actor.operatorType === 'user' && fromStatus === OrderStatus.ACCEPTED && order.riderId) {
      await RiderViolation.create(
        {
          riderId: order.riderId,
          orderId: order.id,
          type: 'user_cancel',
          source: 'system',
          action: 'record',
          description: '用户取件前取消订单，骑士记一次违规',
        },
        { transaction },
      );
    }

    await OrderStatusLog.create(
      {
        orderId: order.id,
        fromStatus,
        toStatus: OrderStatus.REFUNDED,
        operatorType: actor.operatorType,
        operatorId: actor.operatorId,
        remark: `全额退款 ¥${(order.totalCents / 100).toFixed(2)}：${actor.reason}`,
      },
      { transaction },
    );

    return { refund, order };
  };

  if (outerTransaction) return run(outerTransaction);
  return sequelize.transaction(run);
}
