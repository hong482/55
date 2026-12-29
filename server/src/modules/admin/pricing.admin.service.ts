import { sequelize } from '../../db';
import { PricingConfig, WeightRule } from '../../models/PricingConfig';
import { ApiError } from '../../utils/ApiError';
import { writeWorkbenchLog } from '../cs/workbench-log.service';
import { clearRuntimeRulesCache } from '../pricing/pricing.service';

const DEFAULT_CITY_CODE = '440300';
const WEIGHT_RULES_ERROR = '重量阶梯需包含 ≤5kg、≤10kg 与超重三档';

export interface PricingVersionInput {
  cityCode?: string;
  basePriceCents: number;
  baseDistanceM: number;
  perKmCents: number;
  roadFactor: number;
  weightRules: WeightRule[];
  nightFeeCents: number;
  nightStart: string;
  nightEnd: string;
  maxAmountCents: number;
  serviceRadiusM: number;
  grabRadiusM: number;
  platformFeeRate: number;
  minRating: number;
  changeReason: string;
}

const COMPARABLE_FIELDS: (keyof PricingConfig)[] = [
  'basePriceCents',
  'baseDistanceM',
  'perKmCents',
  'roadFactor',
  'weightRules',
  'nightFeeCents',
  'nightStart',
  'nightEnd',
  'maxAmountCents',
  'serviceRadiusM',
  'grabRadiusM',
  'platformFeeRate',
  'minRating',
];

export function pricingConfigDto(config: PricingConfig) {
  return {
    id: config.id,
    cityCode: config.cityCode,
    basePriceCents: config.basePriceCents,
    baseDistanceM: config.baseDistanceM,
    perKmCents: config.perKmCents,
    roadFactor: Number(config.roadFactor),
    weightRules: config.weightRules || [],
    nightFeeCents: config.nightFeeCents,
    nightStart: config.nightStart,
    nightEnd: config.nightEnd,
    maxAmountCents: config.maxAmountCents,
    serviceRadiusM: config.serviceRadiusM,
    grabRadiusM: config.grabRadiusM,
    platformFeeRate: Number(config.platformFeeRate),
    minRating: Number(config.minRating),
    versionNo: config.versionNo,
    changeReason: config.changeReason,
    createdBy: config.createdBy,
    isActive: Boolean(config.isActive),
    createdAt: config.createdAt,
  };
}

function assertRange(label: string, value: number, min: number, max: number) {
  if (!Number.isFinite(value) || value < min || value > max) {
    throw ApiError.badRequest(`${label}需在 ${min}–${max} 之间`, 40056);
  }
}

function assertInt(label: string, value: number, min: number, max: number) {
  if (!Number.isInteger(value)) {
    throw ApiError.badRequest(`${label}必须为整数`, 40056);
  }
  assertRange(label, value, min, max);
}

function isTime(value: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

function assertWeightRules(rules: WeightRule[]) {
  if (!Array.isArray(rules)) throw ApiError.badRequest(WEIGHT_RULES_ERROR, 40056);

  const tier1 = rules.find((rule) => rule.maxKg === 5);
  const tier2 = rules.find((rule) => rule.maxKg === 10);
  const overTier = rules.find((rule) => rule.overKg !== undefined);

  if (!tier1 || !tier2 || !overTier) {
    throw ApiError.badRequest(WEIGHT_RULES_ERROR, 40056);
  }

  for (const rule of rules) {
    const fees = [rule.feeCents, rule.stepFeeCents].filter(
      (value): value is number => value !== undefined,
    );
    for (const fee of fees) {
      assertInt('重量阶梯金额', fee, 0, 10000);
    }
    if (rule.stepKg !== undefined) {
      assertInt('超重步长', rule.stepKg, 1, 20);
    }
    if (rule.overKg !== undefined) {
      assertInt('超重起点', rule.overKg, 5, 20);
    }
  }
}

function assertInput(input: PricingVersionInput) {
  assertInt('基础价', input.basePriceCents, 100, 10000);
  assertInt('基础里程', input.baseDistanceM, 1000, 10000);
  assertInt('里程单价', input.perKmCents, 50, 2000);
  assertRange('道路系数', input.roadFactor, 1, 3);
  assertWeightRules(input.weightRules);
  assertInt('夜间费用', input.nightFeeCents, 0, 5000);
  if (!isTime(input.nightStart) || !isTime(input.nightEnd)) {
    throw ApiError.badRequest('夜间时段格式必须为 HH:mm', 40056);
  }
  if (input.nightStart === input.nightEnd) {
    throw ApiError.badRequest('夜间起止时间不能相同', 40056);
  }
  assertInt('单笔上限', input.maxAmountCents, 1000, 100000);
  assertInt('服务半径', input.serviceRadiusM, 1000, 50000);
  assertInt('抢单半径', input.grabRadiusM, 500, input.serviceRadiusM);
  assertRange('平台服务费率', input.platformFeeRate, 0, 0.5);
  assertRange('最低评分', input.minRating, 1, 5);
  const reason = input.changeReason.trim();
  if (reason.length < 10 || reason.length > 200) {
    throw ApiError.badRequest('变更原因需为 10–200 字', 40056);
  }
}

const NUMERIC_FIELDS = new Set<keyof PricingConfig>([
  'basePriceCents',
  'baseDistanceM',
  'perKmCents',
  'roadFactor',
  'nightFeeCents',
  'maxAmountCents',
  'serviceRadiusM',
  'grabRadiusM',
  'platformFeeRate',
  'minRating',
]);

function diffConfig(current: PricingConfig, input: PricingVersionInput) {
  const changes: Record<string, { from: unknown; to: unknown }> = {};
  for (const field of COMPARABLE_FIELDS) {
    const before = (current as unknown as Record<string, unknown>)[field];
    const after =
      field === 'weightRules'
        ? input.weightRules
        : (input as unknown as Record<string, unknown>)[field];
    let same: boolean;
    if (field === 'weightRules') {
      same = JSON.stringify(before) === JSON.stringify(after);
    } else if (NUMERIC_FIELDS.has(field)) {
      same = Number(before) === Number(after);
    } else {
      same = String(before) === String(after);
    }
    if (!same) {
      changes[field] = { from: before, to: after };
    }
  }
  return changes;
}

export async function listPricingVersions(cityCode = DEFAULT_CITY_CODE) {
  const list = await PricingConfig.findAll({
    where: { cityCode },
    order: [['versionNo', 'DESC']],
    limit: 20,
  });

  const active = list.find((item) => item.isActive);
  return {
    list: list.map(pricingConfigDto),
    active: active ? pricingConfigDto(active) : null,
  };
}

export async function createPricingVersion(adminId: number, input: PricingVersionInput) {
  assertInput(input);

  const cityCode = input.cityCode?.trim() || DEFAULT_CITY_CODE;

  const result = await sequelize.transaction(async (transaction) => {
    const current = await PricingConfig.findOne({
      where: { cityCode, isActive: true },
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    if (!current) throw ApiError.badRequest('计价配置未初始化，请联系管理员', 50001);

    const changes = diffConfig(current, input);
    if (Object.keys(changes).length === 0) {
      throw ApiError.badRequest('计价配置未发生变化', 40057);
    }

    const maxVersion = await PricingConfig.max<number, PricingConfig>('versionNo', {
      where: { cityCode },
      transaction,
    });

    await PricingConfig.update(
      { isActive: false },
      { where: { cityCode, isActive: true }, transaction },
    );

    const created = await PricingConfig.create(
      {
        cityCode,
        basePriceCents: input.basePriceCents,
        baseDistanceM: input.baseDistanceM,
        perKmCents: input.perKmCents,
        roadFactor: input.roadFactor,
        weightRules: input.weightRules,
        nightFeeCents: input.nightFeeCents,
        nightStart: input.nightStart,
        nightEnd: input.nightEnd,
        maxAmountCents: input.maxAmountCents,
        serviceRadiusM: input.serviceRadiusM,
        grabRadiusM: input.grabRadiusM,
        platformFeeRate: input.platformFeeRate,
        minRating: input.minRating,
        isActive: true,
        versionNo: Number(maxVersion || 0) + 1,
        changeReason: input.changeReason.trim(),
        createdBy: adminId,
      },
      { transaction },
    );

    await writeWorkbenchLog(
      {
        accountId: adminId,
        role: 'admin',
        action: 'pricing_update',
        targetType: 'pricing',
        targetId: created.id,
        detail: {
          versionNo: created.versionNo,
          changeReason: created.changeReason,
          changes,
        },
      },
      transaction,
    );

    return created;
  });

  clearRuntimeRulesCache();
  return pricingConfigDto(result);
}
