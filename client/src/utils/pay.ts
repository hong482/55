const KEY_PREFIX = 'paykey:';

/** 同一订单复用同一个幂等键，重复发起支付不会产生多张支付单 */
export function getPaymentKey(orderId: number): string {
  const storageKey = `${KEY_PREFIX}${orderId}`;
  const cached = uni.getStorageSync(storageKey) as string;
  if (cached) return cached;

  const key = `mp_${orderId}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`.slice(0, 64);
  uni.setStorageSync(storageKey, key);
  return key;
}

/** 平台无关的模拟支付确认弹窗 */
export function askMockPay(amountCents: number): Promise<boolean> {
  return new Promise((resolve) => {
    uni.showModal({
      title: '模拟支付',
      content: `需支付 ¥${(amountCents / 100).toFixed(2)}，本单使用课程演示虚拟支付。`,
      confirmText: '确认支付',
      cancelText: '稍后支付',
      confirmColor: '#ff6a00',
      success: (res) => resolve(Boolean(res.confirm)),
      fail: () => resolve(false),
    });
  });
}
