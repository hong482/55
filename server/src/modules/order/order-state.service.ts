import { literal, Op, Transaction } from 'sequelize';
import { DISPATCH } from '../../config/dispatch';
import { sequelize } from '../../db';
import { Order, OrderStatusLog, Rider, RiderIncome } from '../../models';
import { ApiError } from '../../utils/ApiError';
import { logger } from '../../utils/logger';
import { OrderStatus } from './order-status';
import { getRuntimeRules } from '../pricing/pricing.service';

/**
 * 支付成功后的订单状态流转，由支付模块在同一事务内调用。
 * 只允许「待支付 → 待接单」，并校验支付截止时间。
 */
export async function applyPaymentSuccess(orderId: number, transaction: Transaction): Promise<Order> {
  const order = await Order.findByPk(orderId, { transaction, lock: transaction.LOCK.UPDATE });
  if (!order) throw ApiError.notFound('订单不存在');

  if (order.status === OrderStatus.PENDING_ACCEPT) return order;
  if (order.status !== OrderStatus.PENDING_PAYMENT) {
    throw ApiError.badRequest('当前订单状态不允许支付', 40016);
  }
  if (order.payDeadline.getTime() < Date.now()) {
    throw ApiError.badRequest('订单已超时关闭，请重新下单', 40011);
  }

  const now = new Date();
  const rules = await getRuntimeRules();
  await order.update(
    {
      status: OrderStatus.PENDING_ACCEPT,
      poolAt: now,
      grabRadiusM: rules.grabRadiusM,
      expandCount: 0,
      lastExpandAt: null,
      version: order.version + 1,
    },
    { transaction },
  );

  await OrderStatusLog.create(
    {
      orderId: order.id,
      fromStatus: OrderStatus.PENDING_PAYMENT,
      toStatus: OrderStatus.PENDING_ACCEPT,
      operatorType: 'system',
      operatorId: null,
      remark: '支付成功，订单进入附近订单池',
    },
    { transaction },
  );

  return order;
}

export interface CompleteActor {
  operatorType: 'user' | 'system' | 'cs' | 'admin';
  operatorId: number | null;
  remark: string;
}

/**
 * 已送达 → 已完成，并在同一事务内结算骑士收益（order_id 唯一，重复入账跳过）。
 */
export async function completeOrder(orderId: number, actor: CompleteActor): Promise<Order> {
  return sequelize.transaction(async (transaction) => {
    const order = await Order.findByPk(orderId, { transaction, lock: transaction.LOCK.UPDATE });
    if (!order) throw ApiError.notFound('订单不存在');

    if (order.status === OrderStatus.COMPLETED) return order;
    if (order.status !== OrderStatus.DELIVERED) {
      throw ApiError.badRequest('当前订单状态不可确认完成', 40044);
    }

    const completedAt = new Date();
    await order.update(
      {
        status: OrderStatus.COMPLETED,
        completedAt,
        version: order.version + 1,
      },
      { transaction },
    );

    if (order.riderId) {
      const settled = await RiderIncome.findOne({
        where: { orderId: order.id },
        transaction,
      });

      if (!settled) {
        await RiderIncome.create(
          {
            riderId: order.riderId,
            orderId: order.id,
            amountCents: order.riderIncomeCents,
            platformFeeCents: order.platformFeeCents,
            settledAt: completedAt,
          },
          { transaction },
        );

        await Rider.update(
          {
            completedOrders: literal('completed_orders + 1'),
            activeOrders: literal('GREATEST(active_orders - 1, 0)'),
          },
          { where: { id: order.riderId }, transaction },
        );
      }
    }

    await OrderStatusLog.create(
      {
        orderId: order.id,
        fromStatus: OrderStatus.DELIVERED,
        toStatus: OrderStatus.COMPLETED,
        operatorType: actor.operatorType,
        operatorId: actor.operatorId,
        remark: actor.remark,
      },
      { transaction },
    );

    return order;
  });
}

/** 已送达满 24 小时且未申诉的订单自动完成 */
export async function autoCompleteDeliveredOrders(limit = 100): Promise<number> {
  const deadline = new Date(Date.now() - DISPATCH.autoCompleteAfterMs);
  const orders = await Order.findAll({
    where: {
      status: OrderStatus.DELIVERED,
      deliveredAt: { [Op.lt]: deadline },
    },
    order: [['deliveredAt', 'ASC']],
    limit,
  });

  let completed = 0;
  for (const order of orders) {
    try {
      await completeOrder(order.id, {
        operatorType: 'system',
        operatorId: null,
        remark: '已送达满 24 小时自动确认',
      });
      completed += 1;
    } catch (err) {
      logger.error({ err, orderId: order.id }, '自动确认订单失败');
    }
  }

  return completed;
}
