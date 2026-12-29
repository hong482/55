import { Op, WhereOptions } from 'sequelize';
import { sequelize } from '../../db';
import {
  Order,
  Rider,
  RiderCertification,
  RiderIncome,
  RiderPenalty,
  RiderViolation,
} from '../../models';
import { OPS } from '../../config/ops';
import { ApiError } from '../../utils/ApiError';
import { writeWorkbenchLog } from '../cs/workbench-log.service';

export interface PenaltyInput {
  action: 'warning' | 'ban' | 'unban' | 'deduct';
  reason: string;
  days?: number;
  /** 扣款金额（分），action 为 deduct 时必填 */
  amountCents?: number;
}

function riderDto(rider: Rider) {
  return {
    id: rider.id,
    userId: rider.userId,
    realName: rider.realName,
    phone: rider.phone,
    certStatus: rider.certStatus,
    rating: Number(rider.rating),
    ratingCount: rider.ratingCount,
    completedOrders: rider.completedOrders,
    activeOrders: rider.activeOrders,
    acceptEnabled: rider.acceptEnabled,
    bannedUntil: rider.bannedUntil,
    lastLocatedAt: rider.lastLocatedAt,
    createdAt: rider.createdAt,
  };
}

export async function listRiders(query: {
  keyword?: string;
  status: 'all' | 'approved' | 'pending' | 'banned';
  page: number;
  pageSize: number;
}) {
  const where: Record<string | symbol, unknown> = {};

  if (query.status === 'approved') where.certStatus = 'approved';
  else if (query.status === 'pending') where.certStatus = 'pending';
  else if (query.status === 'banned') where.bannedUntil = { [Op.gt]: new Date() };

  if (query.keyword) {
    where[Op.or] = [
      { realName: { [Op.like]: `%${query.keyword}%` } },
      { phone: { [Op.like]: `%${query.keyword}%` } },
    ];
  }

  const { rows, count } = await Rider.findAndCountAll({
    where: where as WhereOptions,
    order: [['createdAt', 'DESC']],
    offset: (query.page - 1) * query.pageSize,
    limit: query.pageSize,
  });

  const ids = rows.map((rider) => rider.id);
  const violationCounts = ids.length
    ? await RiderViolation.findAll({
        where: { riderId: { [Op.in]: ids } },
        attributes: ['riderId', [sequelize.fn('COUNT', sequelize.col('id')), 'count']],
        group: ['rider_id'],
        raw: true,
      })
    : [];
  const countMap = new Map<number, number>(
    violationCounts.map((item) => [
      Number((item as unknown as { riderId: number }).riderId),
      Number((item as unknown as { count: number }).count),
    ]),
  );

  return {
    list: rows.map((rider) => ({
      ...riderDto(rider),
      violationCount: countMap.get(rider.id) || 0,
    })),
    total: count,
    page: query.page,
    pageSize: query.pageSize,
  };
}

export async function getRiderDetail(riderId: number) {
  const rider = await Rider.findByPk(riderId);
  if (!rider) throw ApiError.notFound('骑士不存在');

  const [certifications, violations, violationCount, incomes, penaltyCents, recentOrders] =
    await Promise.all([
      RiderCertification.findAll({
        where: { riderId },
        order: [['createdAt', 'DESC']],
        limit: 10,
      }),
      RiderViolation.findAll({
        where: { riderId },
        order: [['createdAt', 'DESC']],
        limit: 20,
      }),
      RiderViolation.count({ where: { riderId } }),
      RiderIncome.findAll({ where: { riderId }, attributes: ['status', 'amountCents'] }),
      RiderPenalty.sum('amountCents', { where: { riderId } }),
      Order.findAll({
        where: { riderId },
        attributes: ['id', 'orderNo', 'status', 'totalCents', 'riderIncomeCents', 'createdAt'],
        order: [['createdAt', 'DESC']],
        limit: 10,
      }),
    ]);

  const incomeSummary = {
    settledCents: 0,
    frozenCents: 0,
    revokedCents: 0,
    penaltyCents: Number(penaltyCents) || 0,
    netCents: 0,
    orderCount: incomes.length,
  };
  for (const income of incomes) {
    if (income.status === 'settled') incomeSummary.settledCents += income.amountCents;
    else if (income.status === 'frozen') incomeSummary.frozenCents += income.amountCents;
    else if (income.status === 'revoked') incomeSummary.revokedCents += income.amountCents;
  }
  incomeSummary.netCents = Math.max(incomeSummary.settledCents - incomeSummary.penaltyCents, 0);

  return {
    ...riderDto(rider),
    violationCount,
    certifications: certifications.map((item) => ({
      id: item.id,
      status: item.status,
      serviceArea: item.serviceArea,
      rejectReason: item.rejectReason,
      reviewedAt: item.reviewedAt,
      createdAt: item.createdAt,
    })),
    violations: violations.map((item) => ({
      id: item.id,
      orderId: item.orderId,
      type: item.type,
      source: item.source,
      action: item.action,
      description: item.description,
      days: item.days,
      expireAt: item.expireAt,
      createdAt: item.createdAt,
    })),
    incomeSummary,
    recentOrders: recentOrders.map((order) => ({
      id: order.id,
      orderNo: order.orderNo,
      status: order.status,
      totalCents: order.totalCents,
      riderIncomeCents: order.riderIncomeCents,
      createdAt: order.createdAt,
    })),
  };
}

export async function penalizeRider(adminId: number, riderId: number, input: PenaltyInput) {
  const reason = input.reason.trim();
  if (reason.length < 5 || reason.length > 200) {
    throw ApiError.badRequest('请填写 5–200 字的处罚原因', 40065);
  }

  const result = await sequelize.transaction(async (transaction) => {
    const rider = await Rider.findByPk(riderId, {
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    if (!rider) throw ApiError.badRequest('骑士不存在或未通过认证', 40066);

    let expireAt: Date | null = null;
    let days: number | null = null;
    let amountCents: number | null = null;

    if (input.action === 'ban') {
      days = input.days ?? 0;
      if (!Number.isInteger(days) || days < 1 || days > OPS.maxPenaltyDays) {
        throw ApiError.badRequest(`封禁天数需在 1–${OPS.maxPenaltyDays} 天之间`, 40065);
      }
      expireAt = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
      const current = rider.bannedUntil ? new Date(rider.bannedUntil).getTime() : 0;
      const target = new Date(Math.max(current, expireAt.getTime()));
      await rider.update({ bannedUntil: target }, { transaction });
    } else if (input.action === 'unban') {
      if (!rider.bannedUntil || new Date(rider.bannedUntil).getTime() <= Date.now()) {
        throw new ApiError(409, 40906, '骑士处罚状态已变化，请刷新');
      }
      await rider.update({ bannedUntil: null }, { transaction });
    } else if (input.action === 'deduct') {
      amountCents = input.amountCents ?? 0;
      if (!Number.isInteger(amountCents) || amountCents < 1 || amountCents > 100000) {
        throw ApiError.badRequest('扣款金额需在 0.01–1000 元之间', 40065);
      }

      // 只能从骑士已结算的订单收益中扣，且不能超过当前可扣余额
      const [settledCents, deductedCents] = await Promise.all([
        RiderIncome.sum('amountCents', {
          where: { riderId: rider.id, status: 'settled' },
          transaction,
        }),
        RiderPenalty.sum('amountCents', { where: { riderId: rider.id }, transaction }),
      ]);
      const availableCents = (Number(settledCents) || 0) - (Number(deductedCents) || 0);
      if (amountCents > availableCents) {
        throw ApiError.badRequest(
          `扣款金额超过可扣收益，当前可扣 ¥${(Math.max(availableCents, 0) / 100).toFixed(2)}`,
          40067,
        );
      }

      await RiderPenalty.create(
        {
          riderId: rider.id,
          amountCents,
          reason,
          operatorId: adminId,
        },
        { transaction },
      );
    }

    const actionLabel =
      input.action === 'warning'
        ? '警告'
        : input.action === 'ban'
          ? `封禁 ${days} 天`
          : input.action === 'unban'
            ? '解除封禁'
            : `扣款 ¥${((amountCents ?? 0) / 100).toFixed(2)}`;

    const violation = await RiderViolation.create(
      {
        riderId: rider.id,
        orderId: null,
        type: 'manual',
        source: 'admin',
        action: input.action,
        description: `${actionLabel}：${reason}`,
        days,
        expireAt,
        operatorId: adminId,
      },
      { transaction },
    );

    await writeWorkbenchLog(
      {
        accountId: adminId,
        role: 'admin',
        action: 'rider_penalty',
        targetType: 'rider',
        targetId: rider.id,
        detail: { action: input.action, reason, days, amountCents },
      },
      transaction,
    );

    return { rider, violation };
  });

  return {
    rider: riderDto(result.rider),
    violation: {
      id: result.violation.id,
      action: result.violation.action,
      description: result.violation.description,
      days: result.violation.days,
      expireAt: result.violation.expireAt,
      createdAt: result.violation.createdAt,
    },
  };
}
