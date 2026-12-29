<template>
  <view class="page">
    <view class="summary card">
      <view class="summary-item">
        <text class="summary-num">{{ summary.unused }}</text>
        <text class="muted">可用</text>
      </view>
      <view class="summary-item">
        <text class="summary-num">{{ summary.used }}</text>
        <text class="muted">已使用</text>
      </view>
      <view class="summary-item">
        <text class="summary-num">{{ summary.expired }}</text>
        <text class="muted">已过期</text>
      </view>
    </view>

    <view class="tabs">
      <text
        v-for="tab in tabs"
        :key="tab.key"
        class="tab"
        :class="{ active: activeTab === tab.key }"
        @tap="switchTab(tab.key)"
      >
        {{ tab.label }}
      </text>
    </view>

    <view v-if="list.length === 0 && !loading" class="empty">暂无补偿券</view>

    <view v-for="coupon in list" :key="coupon.id" class="coupon-card">
      <view class="amount-box" :class="{ disabled: coupon.status !== 'unused' }">
        <text class="amount">¥{{ formatYuan(coupon.amountCents) }}</text>
        <text class="amount-tip">补偿券</text>
      </view>
      <view class="coupon-body">
        <text class="coupon-no">{{ coupon.couponNo }}</text>
        <text class="coupon-remark">{{ coupon.remark || '平台补偿' }}</text>
        <text class="coupon-expire">有效期至 {{ formatDateTime(coupon.expireAt) }}</text>
        <text v-if="coupon.status === 'used' && coupon.usedAt" class="coupon-used">
          已于 {{ formatDateTime(coupon.usedAt) }} 使用
        </text>
      </view>
      <text class="status-tag" :class="coupon.status">{{ statusText[coupon.status] }}</text>
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { onShow } from '@dcloudio/uni-app';
import { Coupon, CouponStatus, listCoupons } from '@/api/coupon';
import { formatDateTime, formatYuan } from '@/utils/order';
import { toastError } from '@/utils/feedback';

const tabs: { key: CouponStatus; label: string }[] = [
  { key: 'unused', label: '可用' },
  { key: 'used', label: '已使用' },
  { key: 'expired', label: '已过期' },
];

const statusText: Record<CouponStatus, string> = {
  unused: '可使用',
  used: '已使用',
  expired: '已过期',
};

const activeTab = ref<CouponStatus>('unused');
const list = ref<Coupon[]>([]);
const summary = ref({ unused: 0, used: 0, expired: 0 });
const loading = ref(false);

onShow(() => {
  void load();
});

async function load() {
  loading.value = true;
  try {
    const result = await listCoupons(activeTab.value);
    list.value = result.list;
    summary.value = result.summary;
  } catch (err) {
    toastError(err);
  } finally {
    loading.value = false;
  }
}

function switchTab(key: CouponStatus) {
  if (activeTab.value === key) return;
  activeTab.value = key;
  void load();
}
</script>

<style scoped>
.summary {
  display: flex;
  justify-content: space-around;
  padding: 32rpx 0;
}

.summary-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8rpx;
}

.summary-num {
  color: #ff6a00;
  font-size: 44rpx;
  font-weight: 600;
}

.tabs {
  display: flex;
  margin: 24rpx 0;
  background: #fff;
  border-radius: 16rpx;
  padding: 8rpx;
}

.tab {
  flex: 1;
  padding: 18rpx 0;
  text-align: center;
  color: #6b7280;
  font-size: 28rpx;
  border-radius: 12rpx;
}

.tab.active {
  background: #fff1e6;
  color: #ff6a00;
  font-weight: 600;
}

.coupon-card {
  position: relative;
  display: flex;
  align-items: center;
  margin-bottom: 20rpx;
  padding: 28rpx;
  background: #fff;
  border-radius: 20rpx;
}

.amount-box {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  width: 180rpx;
  height: 160rpx;
  border-radius: 16rpx;
  background: linear-gradient(135deg, #ff8a3d, #ff6a00);
  color: #fff;
}

.amount-box.disabled {
  background: #dfe3e8;
}

.amount {
  font-size: 40rpx;
  font-weight: 700;
}

.amount-tip {
  margin-top: 8rpx;
  font-size: 22rpx;
  opacity: 0.9;
}

.coupon-body {
  flex: 1;
  margin-left: 24rpx;
  display: flex;
  flex-direction: column;
  gap: 8rpx;
}

.coupon-no {
  font-size: 26rpx;
  color: #1f2329;
  font-weight: 600;
}

.coupon-remark {
  font-size: 24rpx;
  color: #4e5661;
}

.coupon-expire,
.coupon-used {
  font-size: 22rpx;
  color: #8a9099;
}

.status-tag {
  position: absolute;
  top: 20rpx;
  right: 24rpx;
  font-size: 22rpx;
  color: #ff6a00;
}

.status-tag.used,
.status-tag.expired {
  color: #8a9099;
}
</style>
