export const ORDER_STATUS_TEXT: Record<string, string> = {
  PENDING_PAYMENT: '待支付',
  PENDING_ACCEPT: '待接单',
  ACCEPTED: '已接单',
  PICKED_UP: '已取件',
  DELIVERED: '已送达',
  COMPLETED: '已完成',
  CANCELLED: '已取消',
  REFUNDING: '退款中',
  REFUNDED: '已退款',
  REFUND_FAILED: '退款失败',
  ARBITRATING: '仲裁中',
};

export const REVIEW_TAG_TEXT: Record<string, string> = {
  on_time: '准时送达',
  attitude: '态度很好',
  packaging: '包装完好',
  communication: '沟通顺畅',
  slow: '配送慢',
  bad_attitude: '态度差',
};

export const APPEAL_TYPE_TEXT: Record<string, string> = {
  not_received: '未收到物品',
  damaged: '物品损坏',
  mismatch: '物品不符',
  attitude: '服务态度',
  other: '其他问题',
};

export const APPEAL_STATUS_TEXT: Record<string, string> = {
  open: '待处理',
  processing: '处理中',
  escalated: '已升级',
  resolved: '已处理',
};

export const REFUND_STATUS_TEXT: Record<string, string> = {
  success: '退款成功',
  pending: '退款中',
  failed: '退款失败',
};

export const RESPONSIBILITY_TEXT: Record<string, string> = {
  user: '用户',
  rider: '骑士',
  platform: '平台',
  system: '系统',
};

export const ITEM_TYPE_TEXT: Record<string, string> = {
  document: '文件',
  food: '餐饮',
  grocery: '商超小件',
  flower: '鲜花蛋糕',
  other: '其他',
};

export const RIDER_CANCEL_REASON_TEXT: Record<string, string> = {
  vehicle: '车辆故障',
  contact: '联系不上用户',
  item: '物品违规',
  other: '其他',
};

export function formatYuan(cents: number): string {
  return (cents / 100).toFixed(2);
}

export function formatDateTime(value: string | Date | null | undefined): string {
  if (!value) return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '-';
  const pad = (n: number) => String(n).padStart(2, '0');
  return (
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ` +
    `${pad(date.getHours())}:${pad(date.getMinutes())}`
  );
}

export function distanceKmLabel(meters: number): string {
  return `${(meters / 1000).toFixed(1)} 公里`;
}
