import { Op, WhereOptions } from 'sequelize';
import { sequelize } from '../../db';
import {
  Compensation,
  Order,
  OrderStatusLog,
  OrderTrack,
  Payment,
  Refund,
  Review,
  Rider,
  RiderViolation,
  Ticket,
  User,
} from '../../models';
import { ApiError } from '../../utils/ApiError';
import {
  releaseCouponForOrder,
  toCouponDto,
} from '../compensation/compensation.service';
import { closePendingPayments } from '../payment/payment.service';
import { toOrderDto } from '../order/order.service';
import { OrderStatus } from '../order/order-status';
import { refundOrder } from '../refund/refund.service';
import { writeWorkbenchLog } from './workbench-log.service';

export interface CsActor {
  accountId: number;
  role: 'cs' | 'admin';
}

const CANCELLABLE_STATUSES: string[] = [
  OrderStatus.PENDING_PAYMENT,
  OrderStatus.PENDING_ACCEPT,
  OrderStatus.ACCEPTED,
  OrderStatus.PICKED_UP,
  OrderStatus.DELIVERED,
];

export async function getTodos() {
  const now = new Date();
  const startOfDay = new Date(now);
  startOfDay.setHours(0, 0, 0, 0);

  const acceptDeadline = new Date(now.getTime() - 60 * 60 * 1000);
  const deliverDeadline = new Date(now.getTime() - 90 * 60 * 1000);

  const [appealPending, escalated, timeoutAccept, timeoutDeliver, riderCancelToday, badReviews] =
    await Promise.all([
      Ticket.count({
        where: { type: 'appeal', status: { [Op.in]: ['open', 'processing', 'escalated'] } },
      }),
      Ticket.count({ where: { status: 'escalated' } }),
      Order.count({
        where: { status: OrderStatus.ACCEPTED, acceptedAt: { [Op.lt]: acceptDeadline } },
      }),
      Order.count({
        where: { status: OrderStatus.PICKED_UP, pickedAt: { [Op.lt]: deliverDeadline } },
      }),
      OrderStatusLog.count({
        where: {
          operatorType: 'rider',
          toStatus: OrderStatus.PENDING_ACCEPT,
          createdAt: { [Op.gte]: startOfDay },
        },
      }),
      Ticket.count({ where: { type: 'complaint', status: 'open' } }),
    ]);

  return { appealPending, escalated, timeoutAccept, timeoutDeliver, riderCancelToday, badReviews };
}

export async function listOrders(query: {
  orderNo?: string;
  phone?: string;
  status?: string;
  dateFrom?: string;
  dateTo?: string;
  timeout?: 'accept' | 'deliver';
  riderCancel?: boolean;
  page: number;
  pageSize: number;
}) {
  const where: Record<string | symbol, unknown> = {};
  if (query.orderNo) where.orderNo = { [Op.like]: `%${query.orderNo}%` };
  if (query.status) where.status = query.status;
  if (query.phone) {
    where[Op.or] = [{ pickupPhone: query.phone }, { deliveryPhone: query.phone }];
  }
  if (query.timeout === 'accept') {
    where.status = OrderStatus.ACCEPTED;
    where.acceptedAt = { [Op.lt]: new Date(Date.now() - 60 * 60 * 1000) };
  } else if (query.timeout === 'deliver') {
    where.status = OrderStatus.PICKED_UP;
    where.pickedAt = { [Op.lt]: new Date(Date.now() - 90 * 60 * 1000) };
  }
  if (query.riderCancel) {
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);
    const logs = await OrderStatusLog.findAll({
      where: {
        operatorType: 'rider',
        toStatus: OrderStatus.PENDING_ACCEPT,
        createdAt: { [Op.gte]: startOfDay },
      },
      attributes: ['orderId'],
    });
    where.id = { [Op.in]: [...new Set(logs.map((log) => log.orderId))] };
  }
  if (query.dateFrom || query.dateTo) {
    const createdAt: Record<symbol, Date> = {};
    if (query.dateFrom) createdAt[Op.gte] = new Date(`${query.dateFrom}T00:00:00`);
    if (query.dateTo) createdAt[Op.lte] = new Date(`${query.dateTo}T23:59:59`);
    where.createdAt = createdAt;
  }

  const { rows, count } = await Order.findAndCountAll({
    where: where as WhereOptions,
    include: [
      {
        model: User,
        as: 'user',
        attributes: ['id', 'nickname', 'phone'],
        required: false,
      },
    ],
    order: [['createdAt', 'DESC']],
    offset: (query.page - 1) * query.pageSize,
    limit: query.pageSize,
    distinct: true,
  });

  return {
    list: rows.map((order) => {
      const user = (order as unknown as { user?: User }).user;
      return {
        ...toOrderDto(order),
        user: user ? { id: user.id, nickname: user.nickname, phone: user.phone } : null,
      };
    }),
    total: count,
    page: query.page,
    pageSize: query.pageSize,
  };
}

export async function getOrderDetail(orderId: number) {
  const order = await Order.findByPk(orderId);
  if (!order) throw ApiError.notFound('订单不存在');

  const [
    user,
    rider,
    logs,
    tracks,
    payments,
    refund,
    review,
    tickets,
    riderViolationCount,
    riderViolations,
    compensations,
  ] = await Promise.all([
    User.findByPk(order.userId, { attributes: ['id', 'nickname', 'phone', 'createdAt'] }),
    order.riderId ? Rider.findByPk(order.riderId) : Promise.resolve(null),
    OrderStatusLog.findAll({ where: { orderId }, order: [['createdAt', 'ASC']] }),
    OrderTrack.findAll({
      where: { orderId },
      order: [['reportedAt', 'DESC']],
      limit: 30,
      attributes: ['lng', 'lat', 'reportedAt'],
    }),
    Payment.findAll({
      where: { orderId },
      order: [['createdAt', 'DESC']],
      attributes: ['paymentNo', 'provider', 'amountCents', 'status', 'paidAt', 'createdAt'],
    }),
    Refund.findOne({ where: { orderId } }),
    Review.findOne({ where: { orderId } }),
    Ticket.findAll({ where: { orderId }, order: [['createdAt', 'DESC']] }),
    order.riderId
      ? RiderViolation.count({ where: { riderId: order.riderId } })
      : Promise.resolve(0),
    order.riderId
      ? RiderViolation.findAll({
          where: { riderId: order.riderId },
          order: [['createdAt', 'DESC']],
          limit: 3,
        })
      : Promise.resolve([]),
    Compensation.findAll({
      where: { userId: order.userId },
      order: [['createdAt', 'DESC']],
      limit: 5,
    }),
  ]);

  return {
    ...toOrderDto(order),
    user: user
      ? { id: user.id, nickname: user.nickname, phone: user.phone, createdAt: user.createdAt }
      : null,
    rider: rider
      ? {
          id: rider.id,
          realName: rider.realName,
          phone: rider.phone,
          rating: Number(rider.rating),
          ratingCount: rider.ratingCount,
          completedOrders: rider.completedOrders,
          activeOrders: rider.activeOrders,
          certStatus: rider.certStatus,
          acceptEnabled: rider.acceptEnabled,
          bannedUntil: rider.bannedUntil,
          violationCount: riderViolationCount,
          recentViolations: riderViolations.map((violation) => ({
            id: violation.id,
            type: violation.type,
            action: violation.action,
            description: violation.description,
            days: violation.days,
            expireAt: violation.expireAt,
            createdAt: violation.createdAt,
          })),
        }
      : null,
    compensations: compensations.map(toCouponDto),
    payments: payments.map((payment) => ({
      paymentNo: payment.paymentNo,
      provider: payment.provider,
      amountCents: payment.amountCents,
      status: payment.status,
      paidAt: payment.paidAt,
      createdAt: payment.createdAt,
    })),
    refund: refund
      ? {
          refundNo: refund.refundNo,
          amountCents: refund.amountCents,
          reason: refund.reason,
          responsibility: refund.responsibility,
          status: refund.status,
          refundedAt: refund.refundedAt,
        }
      : null,
    review: review
      ? {
          rating: review.rating,
          tags: review.tags || [],
          content: review.content,
          createdAt: review.createdAt,
        }
      : null,
    tickets: tickets.map((ticket) => ({
      id: ticket.id,
      ticketNo: ticket.ticketNo,
      type: ticket.type,
      source: ticket.source,
      status: ticket.status,
      result: ticket.result,
      description: ticket.description,
      createdAt: ticket.createdAt,
    })),
    tracks: tracks.map((track) => ({
      lng: Number(track.lng),
      lat: Number(track.lat),
      reportedAt: track.reportedAt,
    })),
    statusLogs: logs.map((log) => ({
      fromStatus: log.fromStatus,
      toStatus: log.toStatus,
      operatorType: log.operatorType,
      remark: log.remark,
      createdAt: log.createdAt,
    })),
  };
}

export async function forceCancel(
  actor: CsActor,
  orderId: number,
  reason: string,
  responsibility: 'user' | 'rider' | 'platform',
) {
  return sequelize.transaction(async (transaction) => {
    const order = await Order.findByPk(orderId, { transaction, lock: transaction.LOCK.UPDATE });
    if (!order) throw ApiError.notFound('订单不存在');
    if (!CANCELLABLE_STATUSES.includes(order.status)) {
      throw ApiError.badRequest('当前订单状态不可取消', 40048);
    }

    const paid = await Payment.findOne({
      where: { orderId: order.id, status: 'paid' },
      transaction,
    });

    if (paid) {
      await refundOrder(
        order.id,
        {
          operatorType: actor.role,
          operatorId: actor.accountId,
          reason,
          responsibility,
        },
        transaction,
      );
    } else {
      const fromStatus = order.status;
      await order.update(
        {
          status: OrderStatus.CANCELLED,
          cancelBy: actor.role,
          cancelReason: reason,
          version: order.version + 1,
        },
        { transaction },
      );
      await closePendingPayments(order.id, transaction);
      await releaseCouponForOrder(order, transaction);
      await OrderStatusLog.create(
        {
          orderId: order.id,
          fromStatus,
          toStatus: OrderStatus.CANCELLED,
          operatorType: actor.role,
          operatorId: actor.accountId,
          remark: `客服强制取消（${responsibility}）：${reason}`,
        },
        { transaction },
      );
    }

    await writeWorkbenchLog(
      {
        accountId: actor.accountId,
        role: actor.role,
        action: 'force_cancel',
        targetType: 'order',
        targetId: order.id,
        detail: { reason, responsibility, refunded: Boolean(paid) },
      },
      transaction,
    );

    const updated = await Order.findByPk(order.id, { transaction });
    return toOrderDto(updated || order);
  });
}

export async function refundByCs(actor: CsActor, orderId: number, reason: string) {
  return sequelize.transaction(async (transaction) => {
    const { order } = await refundOrder(
      orderId,
      {
        operatorType: actor.role,
        operatorId: actor.accountId,
        reason,
        responsibility: 'platform',
      },
      transaction,
    );

    await writeWorkbenchLog(
      {
        accountId: actor.accountId,
        role: actor.role,
        action: 'refund',
        targetType: 'order',
        targetId: orderId,
        detail: { reason, amountCents: order.totalCents },
      },
      transaction,
    );

    return toOrderDto(order);
  });
}
