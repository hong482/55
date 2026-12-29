import { Op } from 'sequelize';
import { sequelize } from '../../db';
import {
  Address,
  Compensation,
  Order,
  OrderStatusLog,
  OrderTrack,
  Refund,
  Review,
  Rider,
  Ticket,
} from '../../models';
import { ApiError } from '../../utils/ApiError';
import { generateOrderNo } from '../../utils/bizNo';
import { maskPhone } from '../../utils/mask';
import {
  markCouponUsed,
  releaseCouponForOrder,
  resolveCouponForOrder,
  toCouponDto,
} from '../compensation/compensation.service';
import { closePendingPayments } from '../payment/payment.service';
import { calculatePrice, getActiveConfig, PricingResult } from '../pricing/pricing.service';
import { refundOrder } from '../refund/refund.service';
import { completeOrder } from './order-state.service';
import { OrderStatus } from './order-status';

const PAY_TIMEOUT_MS = 15 * 60 * 1000;
const REVIEW_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;
const APPEAL_WINDOW_MS = 24 * 60 * 60 * 1000;

export interface QuoteInput {
  pickupAddressId: number;
  deliveryAddressId: number;
  weightKg: number;
  pickupAt: Date;
  couponId?: number;
}

export interface CreateOrderInput extends QuoteInput {
  itemType: string;
  remark?: string | null;
}

function fullAddress(address: Address): string {
  return `${address.region}${address.detail}${address.houseNo ? ` ${address.houseNo}` : ''}`;
}

function addressDto(address: Address) {
  return {
    id: address.id,
    name: address.contactName,
    phone: address.contactPhone,
    address: fullAddress(address),
    lng: Number(address.lng),
    lat: Number(address.lat),
  };
}

async function findOwnedAddress(userId: number, id: number): Promise<Address> {
  const address = await Address.findOne({ where: { id, userId, deletedAt: null } });
  if (!address) throw ApiError.notFound('地址不存在，请重新选择');
  return address;
}

async function resolveAddresses(userId: number, input: QuoteInput) {
  if (input.pickupAddressId === input.deliveryAddressId) {
    throw ApiError.badRequest('取件地址与收件地址不能相同', 40018);
  }

  const [pickup, delivery] = await Promise.all([
    findOwnedAddress(userId, input.pickupAddressId),
    findOwnedAddress(userId, input.deliveryAddressId),
  ]);
  return { pickup, delivery };
}

async function calculateForOrder(
  userId: number,
  input: QuoteInput,
): Promise<{ pickup: Address; delivery: Address; pricing: PricingResult }> {
  const { pickup, delivery } = await resolveAddresses(userId, input);
  const config = await getActiveConfig();

  const pricing = calculatePrice(config, {
    pickup: { lng: Number(pickup.lng), lat: Number(pickup.lat) },
    delivery: { lng: Number(delivery.lng), lat: Number(delivery.lat) },
    weightKg: input.weightKg,
    pickupAt: input.pickupAt,
  });

  return { pickup, delivery, pricing };
}

export function toOrderDto(order: Order) {
  const snapshot = (order.pricingSnapshot || {}) as Record<string, unknown>;
  const discountCents = order.discountCents || 0;

  return {
    id: order.id,
    orderNo: order.orderNo,
    status: order.status,
    itemType: order.itemType,
    weightKg: Number(order.weightKg),
    remark: order.remark,
    pickup: {
      name: order.pickupName,
      phone: order.pickupPhone,
      address: order.pickupAddress,
      lng: Number(order.pickupLng),
      lat: Number(order.pickupLat),
    },
    delivery: {
      name: order.deliveryName,
      phone: order.deliveryPhone,
      address: order.deliveryAddress,
      lng: Number(order.deliveryLng),
      lat: Number(order.deliveryLat),
    },
    distanceM: order.distanceM,
    pricing: order.pricingSnapshot,
    grossTotalCents: Number(snapshot.grossTotalCents ?? order.totalCents + discountCents),
    discountCents,
    totalCents: order.totalCents,
    coupon: order.couponId
      ? {
          id: order.couponId,
          couponNo: (snapshot.couponNo as string | undefined) ?? null,
          amountCents: discountCents,
        }
      : null,
    payDeadline: order.payDeadline,
    expectedPickupAt: order.expectedPickupAt,
    poolAt: order.poolAt,
    acceptedAt: order.acceptedAt,
    arrivedAt: order.arrivedAt,
    pickedAt: order.pickedAt,
    deliveredAt: order.deliveredAt,
    completedAt: order.completedAt,
    pickupCode: order.pickupCode,
    pickupPhoto: order.pickupPhoto,
    deliveryPhoto: order.deliveryPhoto,
    deliveryNote: order.deliveryNote,
    grabRadiusM: order.grabRadiusM,
    expandCount: order.expandCount,
    cancelReason: order.cancelReason,
    cancelBy: order.cancelBy,
    createdAt: order.createdAt,
  };
}

function riderCard(rider: Rider) {
  return {
    id: rider.id,
    name: rider.realName,
    rating: Number(rider.rating),
    ratingCount: rider.ratingCount,
    completedOrders: rider.completedOrders,
    phone: rider.phone,
    phoneMasked: maskPhone(rider.phone),
  };
}

export async function quoteOrder(userId: number, input: QuoteInput) {
  const { pickup, delivery, pricing } = await calculateForOrder(userId, input);

  let coupon = null;
  let discountCents = 0;
  if (input.couponId) {
    const resolved = await resolveCouponForOrder(userId, input.couponId, pricing.totalCents);
    coupon = toCouponDto(resolved.coupon);
    discountCents = resolved.discountCents;
  }

  return {
    pickup: addressDto(pickup),
    delivery: addressDto(delivery),
    pricing,
    discountCents,
    payableCents: pricing.totalCents - discountCents,
    coupon,
  };
}

export async function createOrder(userId: number, input: CreateOrderInput) {
  const { pickup, delivery, pricing } = await calculateForOrder(userId, input);
  const couponInfo = input.couponId
    ? await resolveCouponForOrder(userId, input.couponId, pricing.totalCents)
    : null;
  const discountCents = couponInfo?.discountCents ?? 0;
  const payableCents = pricing.totalCents - discountCents;
  const now = new Date();
  const payDeadline = new Date(now.getTime() + PAY_TIMEOUT_MS);

  const order = await sequelize.transaction(async (transaction) => {
    const created = await Order.create(
      {
        orderNo: generateOrderNo(),
        userId,
        riderId: null,
        itemType: input.itemType,
        weightKg: String(input.weightKg),
        pickupName: pickup.contactName,
        pickupPhone: pickup.contactPhone,
        pickupAddress: fullAddress(pickup),
        pickupLng: Number(pickup.lng),
        pickupLat: Number(pickup.lat),
        deliveryName: delivery.contactName,
        deliveryPhone: delivery.contactPhone,
        deliveryAddress: fullAddress(delivery),
        deliveryLng: Number(delivery.lng),
        deliveryLat: Number(delivery.lat),
        distanceM: pricing.distanceM,
        pricingSnapshot: {
          ...pricing,
          grossTotalCents: pricing.totalCents,
          discountCents,
          payableCents,
          couponId: couponInfo?.coupon.id ?? null,
          couponNo: couponInfo?.coupon.couponNo ?? null,
        },
        totalCents: payableCents,
        discountCents,
        couponId: couponInfo?.coupon.id ?? null,
        platformFeeCents: pricing.platformFeeCents,
        riderIncomeCents: pricing.riderIncomeCents,
        status: OrderStatus.PENDING_PAYMENT,
        expectedPickupAt: input.pickupAt,
        remark: input.remark?.trim() || null,
        payDeadline,
        acceptedAt: null,
        pickedAt: null,
        deliveredAt: null,
        completedAt: null,
        cancelReason: null,
        cancelBy: null,
      },
      { transaction },
    );

    if (couponInfo) {
      await markCouponUsed(couponInfo.coupon.id, userId, created.id, transaction);
    }

    await OrderStatusLog.create(
      {
        orderId: created.id,
        fromStatus: 'NONE',
        toStatus: OrderStatus.PENDING_PAYMENT,
        operatorType: 'user',
        operatorId: userId,
        remark: couponInfo
          ? `用户创建订单，使用补偿券抵扣 ${(discountCents / 100).toFixed(2)} 元`
          : '用户创建订单',
      },
      { transaction },
    );

    return created;
  });

  return toOrderDto(order);
}

export async function listOrders(
  userId: number,
  query: { status?: string; page: number; pageSize: number },
) {
  const where: Record<string, unknown> = { userId };
  if (query.status) {
    const statuses = query.status
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);
    where.status = statuses.length > 1 ? { [Op.in]: statuses } : statuses[0];
  }

  const { rows, count } = await Order.findAndCountAll({
    where,
    order: [['createdAt', 'DESC']],
    offset: (query.page - 1) * query.pageSize,
    limit: query.pageSize,
  });

  return {
    list: rows.map(toOrderDto),
    total: count,
    page: query.page,
    pageSize: query.pageSize,
  };
}

export async function getOrderDetail(userId: number, orderId: number) {
  const order = await Order.findOne({ where: { id: orderId, userId } });
  if (!order) throw ApiError.notFound('订单不存在');

  const [logs, rider, latestTrack, refund, review, appeal, coupon] = await Promise.all([
    OrderStatusLog.findAll({
      where: { orderId: order.id },
      order: [['createdAt', 'ASC']],
    }),
    order.riderId ? Rider.findByPk(order.riderId) : Promise.resolve(null),
    OrderTrack.findOne({ where: { orderId: order.id }, order: [['reportedAt', 'DESC']] }),
    Refund.findOne({ where: { orderId: order.id } }),
    Review.findOne({ where: { orderId: order.id } }),
    Ticket.findOne({
      where: { orderId: order.id, type: 'appeal' },
      order: [['createdAt', 'DESC']],
    }),
    order.couponId ? Compensation.findByPk(order.couponId) : Promise.resolve(null),
  ]);

  const activeAppeal = appeal
    ? ['open', 'processing', 'escalated'].includes(appeal.status)
    : false;
  const completedAgo = order.completedAt ? Date.now() - order.completedAt.getTime() : Infinity;
  const canReview =
    order.status === OrderStatus.COMPLETED && completedAgo <= REVIEW_WINDOW_MS && !review;
  const canAppeal =
    (order.status === OrderStatus.PICKED_UP ||
      order.status === OrderStatus.DELIVERED ||
      (order.status === OrderStatus.COMPLETED && completedAgo <= APPEAL_WINDOW_MS)) &&
    !activeAppeal;

  return {
    ...toOrderDto(order),
    rider: rider ? riderCard(rider) : null,
    latestTrack: latestTrack
      ? {
          lng: Number(latestTrack.lng),
          lat: Number(latestTrack.lat),
          reportedAt: latestTrack.reportedAt,
        }
      : null,
    refund: refund
      ? {
          refundNo: refund.refundNo,
          amountCents: refund.amountCents,
          reason: refund.reason,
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
    appeal: appeal
      ? {
          ticketNo: appeal.ticketNo,
          status: appeal.status,
          description: appeal.description,
          images: appeal.images || [],
          result: appeal.result,
          resultRemark: appeal.resultRemark,
          createdAt: appeal.createdAt,
          closedAt: appeal.closedAt,
        }
      : null,
    canReview,
    canAppeal,
    coupon: coupon ? toCouponDto(coupon) : null,
    statusLogs: logs.map((log) => ({
      fromStatus: log.fromStatus,
      toStatus: log.toStatus,
      operatorType: log.operatorType,
      remark: log.remark,
      createdAt: log.createdAt,
    })),
  };
}

export async function confirmOrder(userId: number, orderId: number) {
  const order = await Order.findOne({ where: { id: orderId, userId } });
  if (!order) throw ApiError.notFound('订单不存在');

  if (order.status !== OrderStatus.COMPLETED) {
    if (order.status !== OrderStatus.DELIVERED) {
      throw ApiError.badRequest('当前订单状态不可确认收货', 40044);
    }
    await completeOrder(order.id, {
      operatorType: 'user',
      operatorId: userId,
      remark: '用户确认收货',
    });
  }

  return getOrderDetail(userId, orderId);
}

export async function getOrderTrack(userId: number, orderId: number) {
  const order = await Order.findOne({ where: { id: orderId, userId } });
  if (!order) throw ApiError.notFound('订单不存在');

  const since = new Date(Date.now() - 30 * 60 * 1000);
  const [points, rider] = await Promise.all([
    OrderTrack.findAll({
      where: { orderId: order.id, reportedAt: { [Op.gte]: since } },
      order: [['reportedAt', 'ASC']],
      limit: 120,
    }),
    order.riderId ? Rider.findByPk(order.riderId) : Promise.resolve(null),
  ]);

  const latest = points.length > 0 ? points[points.length - 1] : null;

  return {
    rider: rider ? riderCard(rider) : null,
    latest: latest
      ? { lng: Number(latest.lng), lat: Number(latest.lat), reportedAt: latest.reportedAt }
      : null,
    points: points.map((point) => ({
      lng: Number(point.lng),
      lat: Number(point.lat),
      reportedAt: point.reportedAt,
    })),
  };
}

export async function cancelOrder(userId: number, orderId: number, reason?: string) {
  return sequelize.transaction(async (transaction) => {
    const order = await Order.findOne({
      where: { id: orderId, userId },
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    if (!order) throw ApiError.notFound('订单不存在');

    const cancelReason = reason?.trim() || '用户主动取消';

    if (order.status === OrderStatus.PENDING_ACCEPT || order.status === OrderStatus.ACCEPTED) {
      const { order: refunded } = await refundOrder(
        order.id,
        {
          operatorType: 'user',
          operatorId: userId,
          reason: cancelReason,
          responsibility: 'user',
        },
        transaction,
      );
      return toOrderDto(refunded);
    }

    if (order.status !== OrderStatus.PENDING_PAYMENT) {
      throw ApiError.badRequest('当前订单状态不可自助取消', 40015);
    }

    await order.update(
      {
        status: OrderStatus.CANCELLED,
        cancelBy: 'user',
        cancelReason,
        version: order.version + 1,
      },
      { transaction },
    );

    await closePendingPayments(order.id, transaction);
    await releaseCouponForOrder(order, transaction);
    await OrderStatusLog.create(
      {
        orderId: order.id,
        fromStatus: OrderStatus.PENDING_PAYMENT,
        toStatus: OrderStatus.CANCELLED,
        operatorType: 'user',
        operatorId: userId,
        remark: cancelReason,
      },
      { transaction },
    );

    return toOrderDto(order);
  });
}

export async function closeExpiredOrders(limit = 100): Promise<number> {
  const expired = await Order.findAll({
    where: {
      status: OrderStatus.PENDING_PAYMENT,
      payDeadline: { [Op.lt]: new Date() },
    },
    order: [['payDeadline', 'ASC']],
    limit,
  });

  let closed = 0;
  for (const item of expired) {
    await sequelize.transaction(async (transaction) => {
      const [updated] = await Order.update(
        {
          status: OrderStatus.CANCELLED,
          cancelBy: 'system',
          cancelReason: '支付超时自动关闭',
          version: item.version + 1,
        },
        { where: { id: item.id, status: OrderStatus.PENDING_PAYMENT }, transaction },
      );

      if (updated === 0) return;

      await closePendingPayments(item.id, transaction);
      await releaseCouponForOrder(item, transaction);
      await OrderStatusLog.create(
        {
          orderId: item.id,
          fromStatus: OrderStatus.PENDING_PAYMENT,
          toStatus: OrderStatus.CANCELLED,
          operatorType: 'system',
          operatorId: null,
          remark: '支付超时自动关闭',
        },
        { transaction },
      );
      closed += 1;
    });
  }

  return closed;
}
