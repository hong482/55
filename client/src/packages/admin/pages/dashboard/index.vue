<template>
  <view class="page">
    <view class="card date-card">
      <text class="row-title">统计日期</text>
      <picker mode="date" :value="date" :end="today" @change="onDateChange">
        <view class="date-picker">{{ date }} ›</view>
      </picker>
    </view>

    <view v-if="loading" class="empty">加载中…</view>

    <template v-else-if="data">
      <view class="metric-grid">
        <view class="metric-card">
          <text class="metric-value">{{ data.metrics.orderCount }}</text>
          <text class="muted">订单量</text>
        </view>
        <view class="metric-card">
          <text class="metric-value">¥{{ formatYuan(data.metrics.gmvCents) }}</text>
          <text class="muted">成交额</text>
        </view>
        <view class="metric-card">
          <text class="metric-value">¥{{ formatYuan(data.metrics.netCents) }}</text>
          <text class="muted">净成交</text>
        </view>
        <view class="metric-card">
          <text class="metric-value">¥{{ formatYuan(data.metrics.refundCents) }}</text>
          <text class="muted">退款金额</text>
        </view>
        <view class="metric-card">
          <text class="metric-value">{{ data.metrics.cancelRate }}%</text>
          <text class="muted">取消率</text>
        </view>
        <view class="metric-card">
          <text class="metric-value">{{ durationText(data.metrics.avgAcceptSeconds) }}</text>
          <text class="muted">平均接单</text>
        </view>
        <view class="metric-card">
          <text class="metric-value">{{ durationText(data.metrics.avgDeliverSeconds) }}</text>
          <text class="muted">平均配送</text>
        </view>
        <view class="metric-card">
          <text class="metric-value">{{ data.metrics.onlineRiderCount }}</text>
          <text class="muted">在线骑士</text>
        </view>
        <view class="metric-card">
          <text class="metric-value">{{ data.metrics.activeRiderCount }}</text>
          <text class="muted">认证骑士</text>
        </view>
        <view class="metric-card">
          <text class="metric-value">{{ data.metrics.avgRating }}</text>
          <text class="muted">平均评分</text>
        </view>
      </view>

      <view class="card">
        <text class="section-title">订单状态分布</text>
        <view v-for="item in data.statusDistribution" :key="item.status" class="bar-row">
          <text class="bar-label">{{ ORDER_STATUS_TEXT[item.status] || item.status }}</text>
          <view class="bar-track">
            <view class="bar-fill" :style="{ width: barWidth(item.count, maxStatus) }" />
          </view>
          <text class="bar-value">{{ item.count }}</text>
        </view>
        <text v-if="data.statusDistribution.length === 0" class="muted">当日暂无订单</text>
      </view>

      <view class="card">
        <text class="section-title">骑士评分分布</text>
        <view v-for="item in data.ratingDistribution" :key="item.rating" class="bar-row">
          <text class="bar-label">{{ item.rating }} 星</text>
          <view class="bar-track">
            <view class="bar-fill rating" :style="{ width: barWidth(item.count, maxRating) }" />
          </view>
          <text class="bar-value">{{ item.count }}</text>
        </view>
      </view>

      <view class="card">
        <text class="section-title">近 7 日订单量</text>
        <view class="trend">
          <view v-for="item in data.trend" :key="item.date" class="trend-col">
            <text class="trend-count">{{ item.orderCount }}</text>
            <view class="trend-bar-wrap">
              <view class="trend-bar" :style="{ height: trendHeight(item.orderCount) }" />
            </view>
            <text class="trend-date">{{ item.date.slice(5) }}</text>
          </view>
        </view>
      </view>
    </template>

    <view v-else class="empty">看板加载失败</view>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { onShow } from '@dcloudio/uni-app';
import { AdminDashboard, getAdminDashboard } from '@/api/admin';
import { authState } from '@/store/auth';
import { toastError } from '@/utils/feedback';
import { formatYuan, ORDER_STATUS_TEXT } from '@/utils/order';

function toDateString(date: Date) {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

const date = ref(toDateString(new Date()));
const today = toDateString(new Date());
const data = ref<AdminDashboard | null>(null);
const loading = ref(true);

const maxStatus = computed(() =>
  Math.max(1, ...(data.value?.statusDistribution.map((item) => item.count) || [0])),
);
const maxRating = computed(() =>
  Math.max(1, ...(data.value?.ratingDistribution.map((item) => item.count) || [0])),
);
const maxTrend = computed(() =>
  Math.max(1, ...(data.value?.trend.map((item) => item.orderCount) || [0])),
);

onShow(() => {
  if (!authState.token || authState.user?.role !== 'admin') {
    uni.reLaunch({ url: '/pages/index/index' });
    return;
  }
  void load();
});

async function load() {
  loading.value = true;
  try {
    data.value = await getAdminDashboard(date.value);
  } catch (err) {
    data.value = null;
    toastError(err);
  } finally {
    loading.value = false;
  }
}

function onDateChange(event: { detail: { value: string } }) {
  date.value = event.detail.value;
  void load();
}

function durationText(seconds: number) {
  if (!seconds) return '—';
  if (seconds < 60) return `${seconds} 秒`;
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  return rest ? `${minutes}分${rest}秒` : `${minutes} 分`;
}

function barWidth(value: number, max: number) {
  return `${Math.max(4, Math.round((value / max) * 100))}%`;
}

function trendHeight(value: number) {
  return `${Math.max(6, Math.round((value / maxTrend.value) * 140))}rpx`;
}
</script>

<style scoped>
.date-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.date-picker {
  padding: 12rpx 24rpx;
  border-radius: 12rpx;
  background: #f5f6f8;
  color: #1f2329;
  font-size: 26rpx;
}

.metric-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 20rpx;
  margin-bottom: 24rpx;
}

.metric-card {
  width: calc(50% - 10rpx);
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: 10rpx;
  padding: 28rpx;
  border-radius: 20rpx;
  background: #fff;
}

.metric-value {
  color: #1f2329;
  font-size: 36rpx;
  font-weight: 600;
}

.bar-row {
  display: flex;
  align-items: center;
  gap: 16rpx;
  margin-top: 18rpx;
}

.bar-label {
  width: 140rpx;
  color: #4e5661;
  font-size: 24rpx;
}

.bar-track {
  flex: 1;
  height: 18rpx;
  border-radius: 9rpx;
  background: #f2f3f5;
  overflow: hidden;
}

.bar-fill {
  height: 100%;
  border-radius: 9rpx;
  background: linear-gradient(90deg, #ffb37a, #ff6a00);
}

.bar-fill.rating {
  background: linear-gradient(90deg, #ffd36e, #ff9f1c);
}

.bar-value {
  width: 60rpx;
  text-align: right;
  color: #8a9099;
  font-size: 24rpx;
}

.trend {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  margin-top: 24rpx;
}

.trend-col {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8rpx;
}

.trend-count {
  color: #8a9099;
  font-size: 22rpx;
}

.trend-bar-wrap {
  display: flex;
  align-items: flex-end;
  height: 150rpx;
}

.trend-bar {
  width: 28rpx;
  border-radius: 8rpx 8rpx 0 0;
  background: linear-gradient(180deg, #ff9a52, #ff6a00);
}

.trend-date {
  color: #8a9099;
  font-size: 20rpx;
}
</style>
