/** M5 运营参数 */
export const OPS = {
  couponValidDays: 30,
  couponMinAmountCents: 100,
  csCouponSingleLimitCents: 1000,
  csCouponDailyLimitCents: 5000,
  adminCouponSingleLimitCents: 10000,
  maxPenaltyDays: 30,
  dashboardOnlineWindowMs: 30 * 60 * 1000,
} as const;
