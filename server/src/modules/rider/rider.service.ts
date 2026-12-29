import { literal, Op, Transaction } from 'sequelize';
import { DISPATCH } from '../../config/dispatch';
import { sequelize } from '../../db';
import {
  Order,
  OrderStatusLog,
  OrderTrack,
  Rider,
  RiderCertification,
  RiderIncome,
  RiderPenalty,
  RiderViolation,
} from '../../models';
import { ApiError } from '../../utils/ApiError';
import { haversineMeters } from '../../utils/geo';
import { maskAddress, maskIdCard, maskPhone } from '../../utils/mask';
import { toOrderDto } from '../order/order.service';
import { OrderStatus } from '../order/order-status';
import { getRuntimeRules } from '../pricing/pricing.service';

export const RIDER_CANCEL_REASONS = {
  vehicle: '车辆故障',
  contact: '联系不上用户',
  item: '物品违规',
  other: '其他',
} as const;

export type RiderCancelReason = keyof typeof RIDER_CANCEL_REASONS;

export interface CertificationInput {
  realName: string;
  phone: string;
  idCardNo: string;
  idCardFront: string;
  idCardBack: string;
  serviceArea: string;
}

export interface PoolQuery {
  lng?: number;
  lat?: number;
  sort: 'created' | 'distance' | 'income';
  page: number;
  pageSize: number;
}

function nowTime() {
  return new Date();
}

function todayString(date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function nextMidnight(date = new Date()): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1, 0, 0, 0, 0);
}

export function riderDto(rider: Rider) {
  return {
    id: rider.id,
    realName: rider.realName,
    phone: rider.phone,
    certStatus: rider.certStatus,
    rating: Number(rider.rating),
    ratingCount: rider.ratingCount,
    completedOrders: rider.completedOrders,
    activeOrders: rider.activeOrders,
    acceptEnabled: Boolean(rider.acceptEnabled),
    bannedUntil: rider.bannedUntil,
    lastLng: rider.lastLng === null ? null : Number(rider.lastLng),
    lastLat: rider.lastLat === null ? null : Number(rider.lastLat),
    lastLocatedAt: rider.lastLocatedAt,
  };
}

export function computeQualification(
  rider: Rider,
  rules: { minRating: number } = { minRating: DISPATCH.minRating },
) {
  const reasons: string[] = [];

  if (rider.certStatus !== 'approved') {
    reasons.push('请先完成实名认证并等待审核通过');
  }
  if (!rider.acceptEnabled) {
    reasons.push('接单开关未开启');
  }
  if (rider.bannedUntil && new Date(rider.bannedUntil).getTime() > Date.now()) {
    reasons.push('当日取消次数超限，次日 0 点后可接单');
  }
  if (rider.activeOrders >= DISPATCH.maxActiveOrders) {
    reasons.push(`当前进行中订单已达上限（${DISPATCH.maxActiveOrders} 单）`);
  }
  if (rider.ratingCount >= DISPATCH.minRatingCount && Number(rider.rating) < rules.minRating) {
    reasons.push(`评分低于接单门槛（${rules.minRating.toFixed(1)} 分），暂时无法抢单`);
  }

  return { eligible: reasons.length === 0, reasons };
}

export async function findRiderByUser(userId: number, transaction?: Transaction) {
  return Rider.findOne({ where: { userId }, transaction });
}

async function requireRider(userId: number) {
  const rider = await findRiderByUser(userId);
  if (!rider) throw ApiError.badRequest('请先提交实名认证', 40033);
  return rider;
}

async function requireQualifiedRider(userId: number) {
  const [rider, rules] = await Promise.all([requireRider(userId), getRuntimeRules()]);
  const qualification = computeQualification(rider, rules);
  if (!qualification.eligible) {
    throw ApiError.badRequest(`暂不满足接单资格：${qualification.reasons[0]}`, 40035);
  }
  return rider;
}

export async function submitCertification(userId: number, input: CertificationInput) {
  return sequelize.transaction(async (transaction) => {
    const existing = await Rider.findOne({
      where: { userId },
      transaction,
      lock: transaction.LOCK.UPDATE,
    });

    if (existing?.certStatus === 'approved') {
      throw ApiError.badRequest('已认证通过，无需重复提交', 40032);
    }
    if (existing?.certStatus === 'pending') {
      throw ApiError.badRequest('认证审核中，请勿重复提交', 40031);
    }

    const rider = existing
      ? await existing.update(
          {
            realName: input.realName,
            phone: input.phone,
            certStatus: 'pending',
            acceptEnabled: false,
          },
          { transaction },
        )
      : await Rider.create(
          {
            userId,
            realName: input.realName,
            phone: input.phone,
            certStatus: 'pending',
            acceptEnabled: false,
            bannedUntil: null,
            cancelCountDate: null,
            lastLng: null,
            lastLat: null,
            lastLocatedAt: null,
          },
          { transaction },
        );

    const certification = await RiderCertification.create(
      {
        riderId: rider.id,
        realName: input.realName,
        idCardNo: maskIdCard(input.idCardNo),
        idCardFront: input.idCardFront,
        idCardBack: input.idCardBack,
        serviceArea: input.serviceArea,
        status: 'pending',
        rejectReason: null,
        reviewedBy: null,
        reviewedAt: null,
      },
      { transaction },
    );

    return {
      riderId: rider.id,
      certificationId: certification.id,
      certStatus: rider.certStatus,
    };
  });
}

export async function getProfile(userId: number) {
  const rider = await findRiderByUser(userId);

  if (!rider) {
    return {
      id: null,
      realName: null,
      phone: null,
      certStatus: 'none',
      rating: 5,
      ratingCount: 0,
      completedOrders: 0,
      activeOrders: 0,
      acceptEnabled: false,
      bannedUntil: null,
      lastLng: null,
      lastLat: null,
      lastLocatedAt: null,
      qualification: { eligible: false, reasons: ['请先完成实名认证'] },
      latestCertification: null,
    };
  }

  const [latestCertification, rules] = await Promise.all([
    RiderCertification.findOne({
      where: { riderId: rider.id },
      order: [['createdAt', 'DESC']],
    }),
    getRuntimeRules(),
  ]);

  return {
    ...riderDto(rider),
    qualification: computeQualification(rider, rules),
    latestCertification: latestCertification
      ? {
          id: latestCertification.id,
          status: latestCertification.status,
          rejectReason: latestCertification.rejectReason,
          serviceArea: latestCertification.serviceArea,
          createdAt: latestCertification.createdAt,
          reviewedAt: latestCertification.reviewedAt,
        }
      : null,
  };
}

export async function setAcceptSwitch(userId: number, enabled: boolean) {
  const rider = await requireRider(userId);

  if (enabled && rider.certStatus !== 'approved') {
    throw ApiError.badRequest('请先完成实名认证', 40033);
  }

  await rider.update({ acceptEnabled: enabled });
  return riderDto(rider);
}

export async function updateLocation(userId: number, lng: number, lat: number) {
  const rider = await requireRider(userId);
  await rider.update({ lastLng: lng, lastLat: lat, lastLocatedAt: nowTime() });
  return { lng, lat, locatedAt: rider.lastLocatedAt };
}

async function resolveLocation(rider: Rider | null, lng?: number, lat?: number) {
  if (Number.isFinite(lng) && Number.isFinite(lat)) {
    return { lng: Number(lng), lat: Number(lat) };
  }
  if (rider?.lastLng !== null && rider?.lastLng !== undefined && rider.lastLat !== null) {
    return { lng: Number(rider.lastLng), lat: Number(rider.lastLat) };
  }
  throw ApiError.badRequest('请先上报位置', 40034);
}

export async function listPool(userId: number, query: PoolQuery) {
  const [rider, rules] = await Promise.all([findRiderByUser(userId), getRuntimeRules()]);
  const qualification = rider
    ? computeQualification(rider, rules)
    : { eligible: false, reasons: ['请先完成实名认证'] };

  const location = await resolveLocation(rider, query.lng, query.lat);
  const radius = DISPATCH.maxGrabRadiusM;
  const latDelta = radius / 111000;
  const lngDelta = radius / (111000 * Math.max(Math.cos((location.lat * Math.PI) / 180), 0.01));

  const candidates = await Order.findAll({
    where: {
      status: OrderStatus.PENDING_ACCEPT,
      riderId: null,
      pickupLat: { [Op.between]: [location.lat - latDelta, location.lat + latDelta] },
      pickupLng: { [Op.between]: [location.lng - lngDelta, location.lng + lngDelta] },
    },
    order: [['createdAt', 'ASC']],
    limit: 200,
  });

  const items = candidates
    .map((order) => {
      const distanceM = haversineMeters(location, {
        lng: Number(order.pickupLng),
        lat: Number(order.pickupLat),
      });
      return { order, distanceM };
    })
    .filter(({ order, distanceM }) => distanceM <= order.grabRadiusM)
    .map(({ order, distanceM }) => ({
      id: order.id,
      orderNo: order.orderNo,
      itemType: order.itemType,
      /** 自己发布的订单只在订单池展示，不允许抢单 */
      isOwn: order.userId === userId,
      weightKg: Number(order.weightKg),
      pickup: {
        address: maskAddress(order.pickupAddress),
        phone: maskPhone(order.pickupPhone),
      },
      delivery: { address: maskAddress(order.deliveryAddress) },
      distanceM: Math.round(distanceM),
      riderIncomeCents: order.riderIncomeCents,
      expectedPickupAt: order.expectedPickupAt,
      grabRadiusM: order.grabRadiusM,
      createdAt: order.createdAt,
    }));

  if (query.sort === 'distance') {
    items.sort((a, b) => a.distanceM - b.distanceM);
  } else if (query.sort === 'income') {
    items.sort((a, b) => b.riderIncomeCents - a.riderIncomeCents);
  } else {
    items.sort(
      (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
    );
  }

  const start = (query.page - 1) * query.pageSize;

  return {
    list: items.slice(start, start + query.pageSize),
    total: items.length,
    page: query.page,
    pageSize: query.pageSize,
    eligible: qualification.eligible,
    reasons: qualification.reasons,
    radiusM: radius,
    location,
  };
}

async function findRiderOrder(riderId: number, orderId: number) {
  const order = await Order.findOne({ where: { id: orderId, riderId } });
  if (!order) throw ApiError.notFound('订单不存在或无权查看');
  return order;
}

export async function getRiderOrderDetail(userId: number, orderId: number) {
  const rider = await requireRider(userId);
  const order = await findRiderOrder(rider.id, orderId);

  const [logs, latestTrack] = await Promise.all([
    OrderStatusLog.findAll({ where: { orderId: order.id }, order: [['createdAt', 'ASC']] }),
    OrderTrack.findOne({ where: { orderId: order.id }, order: [['reportedAt', 'DESC']] }),
  ]);

  return {
    ...toOrderDto(order),
    statusLogs: logs.map((log) => ({
      fromStatus: log.fromStatus,
      toStatus: log.toStatus,
      operatorType: log.operatorType,
      remark: log.remark,
      createdAt: log.createdAt,
    })),
    latestTrack: latestTrack
      ? {
          lng: Number(latestTrack.lng),
          lat: Number(latestTrack.lat),
          reportedAt: latestTrack.reportedAt,
        }
      : null,
  };
}

export async function listActiveOrders(userId: number) {
  const rider = await requireRider(userId);
  const orders = await Order.findAll({
    where: {
      riderId: rider.id,
      status: {
        [Op.in]: [OrderStatus.ACCEPTED, OrderStatus.PICKED_UP, OrderStatus.DELIVERED],
      },
    },
    order: [['acceptedAt', 'DESC']],
  });
  return { list: orders.map(toOrderDto) };
}

export async function grabOrder(
  userId: number,
  orderId: number,
  locationInput?: { lng?: number; lat?: number },
) {
  const rider = await requireQualifiedRider(userId);

  const order = await Order.findByPk(orderId);
  if (!order) throw ApiError.notFound('订单不存在');
  if (order.status !== OrderStatus.PENDING_ACCEPT || order.riderId !== null) {
    throw new ApiError(409, 40903, '订单已被抢走');
  }
  if (order.userId === userId) {
    throw ApiError.badRequest('不能抢自己发布的订单', 40044);
  }

  const location = await resolveLocation(rider, locationInput?.lng, locationInput?.lat);
  const distanceM = haversineMeters(location, {
    lng: Number(order.pickupLng),
    lat: Number(order.pickupLat),
  });
  if (distanceM > order.grabRadiusM) {
    throw ApiError.badRequest(
      `取件点距离 ${(distanceM / 1000).toFixed(1)} 公里，超出当前抢单半径 ${(
        order.grabRadiusM / 1000
      ).toFixed(1)} 公里`,
      40036,
    );
  }

  const now = nowTime();

  await sequelize.transaction(async (transaction) => {
    const [orderUpdated] = await Order.update(
      {
        riderId: rider.id,
        status: OrderStatus.ACCEPTED,
        acceptedAt: now,
        version: literal('version + 1'),
      },
      {
        where: { id: order.id, status: OrderStatus.PENDING_ACCEPT, riderId: null },
        transaction,
      },
    );

    if (orderUpdated === 0) {
      throw new ApiError(409, 40903, '订单已被抢走');
    }

    const [riderUpdated] = await Rider.update(
      { activeOrders: literal('active_orders + 1') },
      {
        where: {
          id: rider.id,
          certStatus: 'approved',
          acceptEnabled: true,
          activeOrders: { [Op.lt]: DISPATCH.maxActiveOrders },
          [Op.or]: [{ bannedUntil: null }, { bannedUntil: { [Op.lt]: now } }],
        },
        transaction,
      },
    );

    if (riderUpdated === 0) {
      throw ApiError.badRequest('接单已达上限或资格变化，请刷新后重试', 40037);
    }

    await OrderStatusLog.create(
      {
        orderId: order.id,
        fromStatus: OrderStatus.PENDING_ACCEPT,
        toStatus: OrderStatus.ACCEPTED,
        operatorType: 'rider',
        operatorId: rider.id,
        remark: '骑士抢单成功',
      },
      { transaction },
    );
  });

  return getRiderOrderDetail(userId, order.id);
}

export async function arrivePickup(userId: number, orderId: number) {
  const rider = await requireRider(userId);
  const order = await findRiderOrder(rider.id, orderId);

  if (order.status !== OrderStatus.ACCEPTED) {
    throw ApiError.badRequest('当前订单状态不可执行该操作', 40044);
  }

  if (!order.arrivedAt) {
    await order.update({ arrivedAt: nowTime() });
  }

  await OrderStatusLog.create({
    orderId: order.id,
    fromStatus: OrderStatus.ACCEPTED,
    toStatus: OrderStatus.ACCEPTED,
    operatorType: 'rider',
    operatorId: rider.id,
    remark: '骑士已到达取件点',
  });

  return getRiderOrderDetail(userId, order.id);
}

export async function pickupOrder(
  userId: number,
  orderId: number,
  input: { code?: string; photo?: string },
) {
  const rider = await requireRider(userId);
  const order = await findRiderOrder(rider.id, orderId);

  if (order.status !== OrderStatus.ACCEPTED) {
    throw ApiError.badRequest('当前订单状态不可执行取件', 40044);
  }

  const code = input.code?.trim() || null;
  const photo = input.photo?.trim() || null;
  if (!code && !photo) {
    throw ApiError.badRequest('取件需提供取件码或照片', 40043);
  }

  await sequelize.transaction(async (transaction) => {
    const [updated] = await Order.update(
      {
        status: OrderStatus.PICKED_UP,
        pickedAt: nowTime(),
        pickupCode: code,
        pickupPhoto: photo,
        version: literal('version + 1'),
      },
      {
        where: { id: order.id, riderId: rider.id, status: OrderStatus.ACCEPTED },
        transaction,
      },
    );
    if (updated === 0) throw ApiError.badRequest('订单状态已变化，请刷新后重试', 40044);

    await OrderStatusLog.create(
      {
        orderId: order.id,
        fromStatus: OrderStatus.ACCEPTED,
        toStatus: OrderStatus.PICKED_UP,
        operatorType: 'rider',
        operatorId: rider.id,
        remark: code ? '骑士确认取件（取件码）' : '骑士确认取件（照片）',
      },
      { transaction },
    );
  });

  return getRiderOrderDetail(userId, order.id);
}

export async function deliverOrder(
  userId: number,
  orderId: number,
  input: { photo: string; note?: string },
) {
  const rider = await requireRider(userId);
  const order = await findRiderOrder(rider.id, orderId);

  if (order.status !== OrderStatus.PICKED_UP) {
    throw ApiError.badRequest('当前订单状态不可确认送达', 40044);
  }

  await sequelize.transaction(async (transaction) => {
    const [updated] = await Order.update(
      {
        status: OrderStatus.DELIVERED,
        deliveredAt: nowTime(),
        deliveryPhoto: input.photo,
        deliveryNote: input.note?.trim() || null,
        version: literal('version + 1'),
      },
      {
        where: { id: order.id, riderId: rider.id, status: OrderStatus.PICKED_UP },
        transaction,
      },
    );
    if (updated === 0) throw ApiError.badRequest('订单状态已变化，请刷新后重试', 40044);

    await OrderStatusLog.create(
      {
        orderId: order.id,
        fromStatus: OrderStatus.PICKED_UP,
        toStatus: OrderStatus.DELIVERED,
        operatorType: 'rider',
        operatorId: rider.id,
        remark: input.note?.trim() || '骑士确认送达',
      },
      { transaction },
    );
  });

  return getRiderOrderDetail(userId, order.id);
}

export async function cancelByRider(
  userId: number,
  orderId: number,
  reason: RiderCancelReason,
) {
  const rider = await requireRider(userId);
  const order = await findRiderOrder(rider.id, orderId);

  if (order.status !== OrderStatus.ACCEPTED) {
    throw ApiError.badRequest('取件后不可取消订单', 40044);
  }

  const now = nowTime();
  const today = todayString(now);

  await sequelize.transaction(async (transaction) => {
    const [orderUpdated] = await Order.update(
      {
        status: OrderStatus.PENDING_ACCEPT,
        riderId: null,
        acceptedAt: null,
        arrivedAt: null,
        poolAt: now,
        lastExpandAt: null,
        version: literal('version + 1'),
      },
      {
        where: { id: order.id, riderId: rider.id, status: OrderStatus.ACCEPTED },
        transaction,
      },
    );
    if (orderUpdated === 0) throw ApiError.badRequest('订单状态已变化，请刷新后重试', 40044);

    const locked = await Rider.findByPk(rider.id, {
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    if (locked) {
      const currentCount = locked.cancelCountDate === today ? locked.cancelCountToday : 0;
      const cancelCount = currentCount + 1;
      await locked.update(
        {
          activeOrders: Math.max(0, locked.activeOrders - 1),
          cancelCountToday: cancelCount,
          cancelCountDate: today,
          bannedUntil:
            cancelCount >= DISPATCH.maxCancelsPerDay ? nextMidnight(now) : locked.bannedUntil,
        },
        { transaction },
      );
    }

    await RiderViolation.create(
      {
        riderId: rider.id,
        orderId: order.id,
        type: 'rider_cancel',
        source: 'system',
        action: 'record',
        description: `骑士取消订单：${RIDER_CANCEL_REASONS[reason]}`,
      },
      { transaction },
    );

    await OrderStatusLog.create(
      {
        orderId: order.id,
        fromStatus: OrderStatus.ACCEPTED,
        toStatus: OrderStatus.PENDING_ACCEPT,
        operatorType: 'rider',
        operatorId: rider.id,
        remark: `骑士取消：${RIDER_CANCEL_REASONS[reason]}`,
      },
      { transaction },
    );
  });

  const updated = await Order.findByPk(order.id);
  if (!updated) throw ApiError.notFound('订单不存在');
  return toOrderDto(updated);
}

export async function reportTrack(userId: number, orderId: number, lng: number, lat: number) {
  const rider = await requireRider(userId);
  const order = await findRiderOrder(rider.id, orderId);

  if (order.status !== OrderStatus.ACCEPTED && order.status !== OrderStatus.PICKED_UP) {
    throw ApiError.badRequest('当前订单状态不可上报位置', 40044);
  }

  const now = nowTime();
  const lastTrack = await OrderTrack.findOne({
    where: { orderId: order.id },
    order: [['reportedAt', 'DESC']],
  });

  if (lastTrack && now.getTime() - new Date(lastTrack.reportedAt).getTime() < DISPATCH.trackMinIntervalMs) {
    throw ApiError.badRequest('位置上报过于频繁', 40038);
  }

  await OrderTrack.create({
    orderId: order.id,
    riderId: rider.id,
    lng,
    lat,
    reportedAt: now,
  });

  const count = await OrderTrack.count({ where: { orderId: order.id } });
  if (count > DISPATCH.trackMaxPoints) {
    const stale = await OrderTrack.findAll({
      where: { orderId: order.id },
      order: [['reportedAt', 'DESC']],
      offset: DISPATCH.trackMaxPoints,
    });
    if (stale.length > 0) {
      await OrderTrack.destroy({ where: { id: { [Op.in]: stale.map((item) => item.id) } } });
    }
  }

  await rider.update({ lastLng: lng, lastLat: lat, lastLocatedAt: now });

  return { reportedAt: now };
}

export async function listIncomes(userId: number, page: number, pageSize: number) {
  const rider = await requireRider(userId);

  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);

  const [
    grossCents,
    grossTodayCents,
    penaltyCents,
    penaltyTodayCents,
    penalties,
    { rows, count },
  ] = await Promise.all([
    RiderIncome.sum('amountCents', { where: { riderId: rider.id } }),
    RiderIncome.sum('amountCents', {
      where: { riderId: rider.id, settledAt: { [Op.gte]: startOfToday } },
    }),
    RiderPenalty.sum('amountCents', { where: { riderId: rider.id } }),
    RiderPenalty.sum('amountCents', {
      where: { riderId: rider.id, createdAt: { [Op.gte]: startOfToday } },
    }),
    RiderPenalty.findAll({
      where: { riderId: rider.id },
      order: [['createdAt', 'DESC']],
      limit: 20,
    }),
    RiderIncome.findAndCountAll({
      where: { riderId: rider.id },
      include: [{ model: Order, as: 'order', attributes: ['id', 'orderNo'] }],
      order: [['settledAt', 'DESC']],
      offset: (page - 1) * pageSize,
      limit: pageSize,
    }),
  ]);

  const totalPenaltyCents = Number(penaltyCents) || 0;
  const todayPenaltyCents = Number(penaltyTodayCents) || 0;

  return {
    summary: {
      totalCents: (Number(grossCents) || 0) - totalPenaltyCents,
      grossCents: Number(grossCents) || 0,
      penaltyCents: totalPenaltyCents,
      todayCents: (Number(grossTodayCents) || 0) - todayPenaltyCents,
      orderCount: count,
    },
    penalties: penalties.map((penalty) => ({
      id: penalty.id,
      amountCents: penalty.amountCents,
      reason: penalty.reason,
      createdAt: penalty.createdAt,
    })),
    list: rows.map((income) => {
      const order = (income as unknown as { order?: { orderNo: string } }).order;
      return {
        id: income.id,
        orderId: income.orderId,
        orderNo: order?.orderNo || '',
        amountCents: income.amountCents,
        platformFeeCents: income.platformFeeCents,
        settledAt: income.settledAt,
      };
    }),
    total: count,
    page,
    pageSize,
  };
}
