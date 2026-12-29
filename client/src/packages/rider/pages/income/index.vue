<template>
  <view class="page">
    <view class="hero-card">
      <text class="hero-title">¥{{ formatYuan(summary.totalCents) }}</text>
      <text class="hero-desc">累计收益（已扣除平台服务费与处罚扣款）</text>
      <view class="summary-row">
        <view class="summary-item">
          <text class="summary-value">¥{{ formatYuan(summary.todayCents) }}</text>
          <text class="summary-label">今日</text>
        </view>
        <view class="summary-item">
          <text class="summary-value">{{ summary.orderCount }}</text>
          <text class="summary-label">结算单数</text>
        </view>
        <view class="summary-item">
          <text class="summary-value">-¥{{ formatYuan(summary.penaltyCents) }}</text>
          <text class="summary-label">处罚扣款</text>
        </view>
      </view>
    </view>

    <view v-if="penalties.length > 0" class="card">
      <text class="section-title">处罚扣款记录</text>
      <view v-for="item in penalties" :key="item.id" class="income-row">
        <view class="income-main">
          <text class="income-order">{{ item.reason }}</text>
          <text class="income-meta">{{ formatDateTime(item.createdAt) }}</text>
        </view>
        <text class="penalty-amount">-¥{{ formatYuan(item.amountCents) }}</text>
      </view>
    </view>

    <view v-if="loading && list.length === 0" class="empty">加载中…</view>

    <view v-else-if="list.length === 0" class="empty">
      <text>暂无收益记录</text>
      <text class="empty-sub">完成配送后收益会记入这里</text>
    </view>

    <view v-else class="card">
      <view v-for="item in list" :key="item.id" class="income-row">
        <view class="income-main">
          <text class="income-order">{{ item.orderNo || `订单 #${item.orderId}` }}</text>
          <text class="income-meta">
            服务费 ¥{{ formatYuan(item.platformFeeCents) }} · {{ formatDateTime(item.settledAt) }}
          </text>
        </view>
        <text class="income-amount">+¥{{ formatYuan(item.amountCents) }}</text>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { onReachBottom, onShow } from '@dcloudio/uni-app';
import { listRiderIncomes, RiderIncomeItem, RiderPenaltyItem } from '@/api/rider';
import { authState } from '@/store/auth';
import { toastError } from '@/utils/feedback';
import { formatDateTime, formatYuan } from '@/utils/order';

const summary = ref({
  totalCents: 0,
  grossCents: 0,
  penaltyCents: 0,
  todayCents: 0,
  orderCount: 0,
});
const penalties = ref<RiderPenaltyItem[]>([]);
const list = ref<RiderIncomeItem[]>([]);
const page = ref(1);
const hasMore = ref(true);
const loading = ref(false);

onShow(() => {
  if (!authState.token || authState.user?.role !== 'user') {
    uni.reLaunch({ url: '/pages/index/index' });
    return;
  }
  void load(true);
});

onReachBottom(() => {
  if (hasMore.value) void load();
});

async function load(reset = false) {
  if (loading.value) return;

  if (reset) {
    list.value = [];
    page.value = 1;
    hasMore.value = true;
  }
  if (!hasMore.value) return;

  loading.value = true;
  try {
    const res = await listRiderIncomes({ page: page.value, pageSize: 20 });
    summary.value = res.summary;
    penalties.value = res.penalties || [];
    list.value = reset ? res.list : [...list.value, ...res.list];
    hasMore.value = list.value.length < res.total;
    page.value += 1;
  } catch (err) {
    toastError(err);
  } finally {
    loading.value = false;
  }
}
</script>

<style scoped>
.summary-row {
  display: flex;
  gap: 60rpx;
  margin-top: 28rpx;
}

.summary-item {
  display: flex;
  flex-direction: column;
}

.summary-value {
  font-size: 32rpx;
  font-weight: 600;
}

.summary-label {
  margin-top: 4rpx;
  font-size: 22rpx;
  opacity: 0.85;
}

.income-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 24rpx 0;
}

.income-row + .income-row {
  border-top: 1rpx solid #f0f1f3;
}

.income-main {
  flex: 1;
  padding-right: 20rpx;
}

.income-order {
  display: block;
  color: #1f2329;
  font-size: 26rpx;
}

.income-meta {
  display: block;
  margin-top: 8rpx;
  color: #8a9099;
  font-size: 22rpx;
}

.income-amount {
  color: #2f9e5f;
  font-size: 30rpx;
  font-weight: 600;
}

.penalty-amount {
  color: #e5484d;
  font-size: 30rpx;
  font-weight: 600;
}

.section-title {
  display: block;
  margin-bottom: 8rpx;
  color: #1f2329;
  font-size: 28rpx;
  font-weight: 600;
}

.empty-sub {
  display: block;
  margin-top: 12rpx;
  font-size: 24rpx;
}
</style>
