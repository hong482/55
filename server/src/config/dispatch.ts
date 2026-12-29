/** 抢单与履约参数（M3 使用常量，M5 再接入管理工作台配置） */
export const DISPATCH = {
  defaultGrabRadiusM: 3000,
  defaultServiceRadiusM: 10000,
  maxGrabRadiusM: 10000,
  expandStepM: 1000,
  expandAfterMs: 15 * 60 * 1000,
  maxActiveOrders: 4,
  minRating: 4.0,
  minRatingCount: 5,
  acceptDeadlineForPoolMs: 30 * 60 * 1000,
  trackMinIntervalMs: 10 * 1000,
  trackMaxPoints: 240,
  autoCompleteAfterMs: 24 * 60 * 60 * 1000,
  maxCancelsPerDay: 3,
} as const;
