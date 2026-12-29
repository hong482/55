import { DISPATCH } from '../../config/dispatch';
import { PricingConfig } from '../../models';
import { ApiError } from '../../utils/ApiError';
import { haversineMeters, Point } from '../../utils/geo';

const DEFAULT_CITY_CODE = '440300';
const MIN_WEIGHT_KG = 0.1;
const MAX_WEIGHT_KG = 20;
const RUNTIME_RULES_TTL_MS = 60 * 1000;

export interface RuntimeRules {
  serviceRadiusM: number;
  grabRadiusM: number;
  minRating: number;
}

let runtimeRulesCache: { rules: RuntimeRules; expiresAt: number } | null = null;

export interface PricingInput {
  pickup: Point;
  delivery: Point;
  weightKg: number;
  pickupAt: Date;
}

export interface PricingResult {
  configId: number;
  cityCode: string;
  straightDistanceM: number;
  distanceM: number;
  billableKm: number;
  basePriceCents: number;
  mileageCents: number;
  weightCents: number;
  nightCents: number;
  totalCents: number;
  platformFeeCents: number;
  riderIncomeCents: number;
  nightApplied: boolean;
}

function minutesOfDay(value: string): number {
  const [hour, minute] = value.split(':').map(Number);
  return hour * 60 + minute;
}

function isNight(pickupAt: Date, start: string, end: string): boolean {
  const current = pickupAt.getHours() * 60 + pickupAt.getMinutes();
  const startMinutes = minutesOfDay(start);
  const endMinutes = minutesOfDay(end);

  return startMinutes > endMinutes
    ? current >= startMinutes || current < endMinutes
    : current >= startMinutes && current < endMinutes;
}

function calcWeightCents(config: PricingConfig, weightKg: number): number {
  const rules = config.weightRules || [];
  const tier1 = rules.find((r) => r.maxKg === 5)?.feeCents ?? 0;
  const tier2 = rules.find((r) => r.maxKg === 10)?.feeCents ?? 0;
  const overTier = rules.find((r) => r.overKg !== undefined);

  if (weightKg <= 5) return tier1;
  if (weightKg <= 10) return tier2;

  const overKg = overTier?.overKg ?? 10;
  const stepKg = overTier?.stepKg ?? 5;
  const stepFee = overTier?.stepFeeCents ?? 0;
  return tier2 + Math.ceil((weightKg - overKg) / stepKg) * stepFee;
}

export async function getActiveConfig(cityCode = DEFAULT_CITY_CODE): Promise<PricingConfig> {
  const config = await PricingConfig.findOne({
    where: { cityCode, isActive: true },
    order: [['createdAt', 'DESC']],
  });

  if (!config) {
    throw new ApiError(500, 50001, '计价配置未初始化，请联系管理员');
  }
  return config;
}

/** 运行时规则：抢单半径、服务半径、最低评分，缓存 60 秒，失败回退常量 */
export async function getRuntimeRules(): Promise<RuntimeRules> {
  if (runtimeRulesCache && runtimeRulesCache.expiresAt > Date.now()) {
    return runtimeRulesCache.rules;
  }

  try {
    const config = await getActiveConfig();
    const rules: RuntimeRules = {
      serviceRadiusM: config.serviceRadiusM,
      grabRadiusM: config.grabRadiusM,
      minRating: Number(config.minRating),
    };
    runtimeRulesCache = { rules, expiresAt: Date.now() + RUNTIME_RULES_TTL_MS };
    return rules;
  } catch {
    return {
      serviceRadiusM: DISPATCH.defaultServiceRadiusM,
      grabRadiusM: DISPATCH.defaultGrabRadiusM,
      minRating: DISPATCH.minRating,
    };
  }
}

export function clearRuntimeRulesCache() {
  runtimeRulesCache = null;
}

export function calculatePrice(config: PricingConfig, input: PricingInput): PricingResult {
  if (!Number.isFinite(input.weightKg) || input.weightKg < MIN_WEIGHT_KG) {
    throw ApiError.badRequest('请填写正确的物品重量', 40012);
  }
  if (input.weightKg > MAX_WEIGHT_KG) {
    throw ApiError.badRequest('物品超过 20kg，请联系客服处理', 40012);
  }

  const straightDistanceM = haversineMeters(input.pickup, input.delivery);
  if (straightDistanceM > config.serviceRadiusM) {
    throw ApiError.badRequest(
      `收件地址超出 ${(config.serviceRadiusM / 1000).toFixed(0)} 公里服务范围`,
      40010,
    );
  }

  const distanceM = Math.round(straightDistanceM * Number(config.roadFactor));
  const billableKm = Math.max(1, Math.ceil(distanceM / 1000));
  const baseKm = config.baseDistanceM / 1000;
  const mileageCents = Math.max(0, billableKm - baseKm) * config.perKmCents;
  const weightCents = calcWeightCents(config, input.weightKg);
  const nightApplied = isNight(input.pickupAt, config.nightStart, config.nightEnd);
  const nightCents = nightApplied ? config.nightFeeCents : 0;

  const totalCents = config.basePriceCents + mileageCents + weightCents + nightCents;
  if (totalCents > config.maxAmountCents) {
    throw ApiError.badRequest(
      `订单金额超过单笔上限（${(config.maxAmountCents / 100).toFixed(0)} 元），请联系客服`,
      40014,
    );
  }

  const platformFeeCents = Math.floor(totalCents * Number(config.platformFeeRate));

  return {
    configId: config.id,
    cityCode: config.cityCode,
    straightDistanceM: Math.round(straightDistanceM),
    distanceM,
    billableKm,
    basePriceCents: config.basePriceCents,
    mileageCents,
    weightCents,
    nightCents,
    totalCents,
    platformFeeCents,
    riderIncomeCents: totalCents - platformFeeCents,
    nightApplied,
  };
}
