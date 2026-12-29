import { Op } from 'sequelize';
import { OPS } from '../../config/ops';
import { Order, Payment, Refund, Rider, RiderCertification } from '../../models';
import { ApiError } from '../../utils/ApiError';
import { getTodos } from '../cs/cs.service';
import { OrderStatus } from '../order/order-status';

function pad(value: number) {
  return String(value).padStart(2, '0');
}

function toDateString(date: Date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function parseDate(value?: string) {
  if (!value) return new Date();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw ApiError.badRequest('看板日期格式不合法', 40067);
  }
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) {
    throw ApiError.badRequest('看板日期格式不合法', 40067);
  }
  return date;
}

function dayRange(start: Date) {
  const end = new Date(start.getTime() + 24 * 60 * 60 * 1000);
  return { start, end };
}

function average(values: number[]) {
  if (values.length === 0) return 0;
  return Math.round(values.reduce((sum, value) => sum + value, 0) / values.length);
}

export async function getDashboard(dateText?: string) {
  const dayStart = parseDate(dateText);
  const { start, end } = dayRange(dayStart);

  const onlineSince = new Date(Date.now() - OPS.dashboardOnlineWindowMs);

  const [
    orderCount,
    paidPayments,
    refundCentsRaw,
    cancelCount,
    acceptedOrders,
    completedOrders,
    statusRows,
    approvedRiders,
    onlineRiderCount,
    activeRiderCount,
    pendingCerts,
    todos,
  ] = await Promise.all([
    Order.count({ where: { createdAt: { [Op.gte]: start, [Op.lt]: end } } }),
    Payment.findAll({
      where: { status: 'paid', paidAt: { [Op.gte]: start, [Op.lt]: end } },
      attributes: ['orderId', 'amountCents'],
    }),
    Refund.sum('amountCents', {
      where: { status: 'success', refundedAt: { [Op.gte]: start, [Op.lt]: end } },
    }),
    Order.count({
      where: {
        createdAt: { [Op.gte]: start, [Op.lt]: end },
        status: { [Op.in]: [OrderStatus.CANCELLED, OrderStatus.REFUNDED] },
      },
    }),
    Order.findAll({
      where: {
        acceptedAt: { [Op.gte]: start, [Op.lt]: end },
        poolAt: { [Op.ne]: null },
      },
      attributes: ['poolAt', 'acceptedAt'],
    }),
    Order.findAll({
      where: {
        completedAt: { [Op.gte]: start, [Op.lt]: end },
        pickedAt: { [Op.ne]: null },
      },
      attributes: ['pickedAt', 'completedAt'],
    }),
    Order.findAll({
      where: { createdAt: { [Op.gte]: start, [Op.lt]: end } },
      attributes: ['status'],
    }),
    Rider.findAll({
      where: { certStatus: 'approved', ratingCount: { [Op.gt]: 0 } },
      attributes: ['rating'],
    }),
    Rider.count({
      where: {
        certStatus: 'approved',
        acceptEnabled: true,
        lastLocatedAt: { [Op.gte]: onlineSince },
        [Op.or]: [{ bannedUntil: null }, { bannedUntil: { [Op.lte]: new Date() } }],
      },
    }),
    Rider.count({ where: { certStatus: 'approved' } }),
    RiderCertification.count({ where: { status: 'pending' } }),
    getTodos(),
  ]);

  const gmvCents = paidPayments.reduce((sum, payment) => sum + payment.amountCents, 0);
  const paidOrderCount = new Set(paidPayments.map((payment) => payment.orderId)).size;
  const refundCents = Number(refundCentsRaw || 0);

  const statusDistributionMap = new Map<string, number>();
  for (const order of statusRows) {
    statusDistributionMap.set(order.status, (statusDistributionMap.get(order.status) || 0) + 1);
  }

  const ratingMap = new Map<number, number>([
    [1, 0],
    [2, 0],
    [3, 0],
    [4, 0],
    [5, 0],
  ]);
  let ratingSum = 0;
  for (const rider of approvedRiders) {
    const rating = Number(rider.rating);
    ratingSum += rating;
    const bucket = Math.min(5, Math.max(1, Math.round(rating)));
    ratingMap.set(bucket, (ratingMap.get(bucket) || 0) + 1);
  }

  const days = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(start.getTime() - (6 - index) * 24 * 60 * 60 * 1000);
    return toDateString(date);
  });

  const trend = await Promise.all(
    days.map(async (date) => {
      const trendStart = new Date(`${date}T00:00:00`);
      const trendEnd = new Date(trendStart.getTime() + 24 * 60 * 60 * 1000);
      const [count, amount] = await Promise.all([
        Order.count({ where: { createdAt: { [Op.gte]: trendStart, [Op.lt]: trendEnd } } }),
        Payment.sum('amountCents', {
          where: { status: 'paid', paidAt: { [Op.gte]: trendStart, [Op.lt]: trendEnd } },
        }),
      ]);
      return { date, orderCount: count, gmvCents: Number(amount || 0) };
    }),
  );

  return {
    date: toDateString(dayStart),
    metrics: {
      orderCount,
      paidOrderCount,
      gmvCents,
      refundCents,
      netCents: gmvCents - refundCents,
      cancelRate: orderCount ? Math.round((cancelCount / orderCount) * 1000) / 10 : 0,
      avgAcceptSeconds: average(
        acceptedOrders
          .filter((order) => order.poolAt && order.acceptedAt)
          .map((order) =>
            Math.max(
              0,
              Math.round(
                (new Date(order.acceptedAt!).getTime() - new Date(order.poolAt!).getTime()) / 1000,
              ),
            ),
          ),
      ),
      avgDeliverSeconds: average(
        completedOrders
          .filter((order) => order.pickedAt && order.completedAt)
          .map((order) =>
            Math.max(
              0,
              Math.round(
                (new Date(order.completedAt!).getTime() - new Date(order.pickedAt!).getTime()) / 1000,
              ),
            ),
          ),
      ),
      onlineRiderCount,
      activeRiderCount,
      avgRating: approvedRiders.length
        ? Math.round((ratingSum / approvedRiders.length) * 10) / 10
        : 0,
    },
    statusDistribution: [...statusDistributionMap.entries()].map(([status, count]) => ({
      status,
      count,
    })),
    ratingDistribution: [...ratingMap.entries()].map(([rating, count]) => ({ rating, count })),
    trend,
    todos: { ...todos, pendingCerts },
  };
}
