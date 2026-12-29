<template>
  <view class="page pool-page">
    <view v-if="locationError" class="notice">
      <text class="notice-title">定位未开启</text>
      <text class="notice-line">· 需要获取你的位置才能匹配附近订单</text>
      <view class="btn-ghost notice-btn" @tap="openLocationSetting">打开位置权限</view>
    </view>
    <view v-else-if="pool && !pool.eligible" class="notice">
      <text class="notice-title">暂不可抢单</text>
      <text v-for="(item, index) in pool.reasons" :key="index" class="notice-line">· {{ item }}</text>
    </view>
    <view v-else class="notice notice-ok">
      <text class="notice-line">附近 {{ radiusKm }} 公里内订单，先到先得</text>
    </view>

    <view class="tabs">
      <view
        v-for="tab in sortTabs"
        :key="tab.value"
        class="tab"
        :class="{ active: sort === tab.value }"
        @tap="switchSort(tab.value)"
      >
        {{ tab.label }}
      </view>
      <view class="refresh" @tap="chooseViewLocation">选择位置</view>
      <view class="refresh" @tap="load">刷新</view>
    </view>

    <view v-if="loading && orders.length === 0" class="empty">正在获取附近订单…</view>

    <view v-else-if="orders.length === 0" class="empty">
      <text>附近暂无待接订单</text>
      <text class="empty-sub">稍后再来看看，或检查接单开关与定位</text>
    </view>

    <view v-else>
      <view v-for="item in orders" :key="item.id" class="card order-card">
        <view class="order-head">
          <view class="head-left">
            <view class="distance">{{ (item.distanceM / 1000).toFixed(1) }} km</view>
            <text v-if="item.isOwn" class="own-tag">自己发布</text>
          </view>
          <text class="income">预计 ¥{{ formatYuan(item.riderIncomeCents) }}</text>
        </view>

        <view class="route">
          <view class="route-row">
            <text class="dot dot-pickup">取</text>
            <text class="route-text">{{ item.pickup.address }}</text>
          </view>
          <view class="route-row">
            <text class="dot dot-delivery">送</text>
            <text class="route-text">{{ item.delivery.address }}</text>
          </view>
        </view>

        <view class="order-meta">
          <text>{{ item.weightKg }} kg</text>
          <text>·</text>
          <text>期望取件 {{ formatDateTime(item.expectedPickupAt) }}</text>
        </view>

        <view class="order-foot">
          <text class="order-no">{{ item.orderNo }}</text>
          <view
            class="grab-btn"
            :class="{ disabled: !pool?.eligible || grabbing === item.id || item.isOwn }"
            @tap="onGrab(item)"
          >
            {{ item.isOwn ? '不可抢自己的单' : grabbing === item.id ? '抢单中…' : '立即抢单' }}
          </view>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { onShow } from '@dcloudio/uni-app';
import { adapter } from '@/adapters';
import { getOrderPool, grabOrder, PoolOrder, PoolResult, reportLocation } from '@/api/rider';
import { authState } from '@/store/auth';
import { toastError, toastSuccess } from '@/utils/feedback';
import { formatDateTime, formatYuan } from '@/utils/order';
import { getRiderViewLocation, saveRiderViewLocation } from '@/utils/riderLocation';

type SortValue = 'created' | 'distance' | 'income';

const sortTabs: { label: string; value: SortValue }[] = [
  { label: '最新', value: 'created' },
  { label: '距离', value: 'distance' },
  { label: '收入', value: 'income' },
];

const sort = ref<SortValue>('created');
const pool = ref<PoolResult | null>(null);
const loading = ref(false);
const grabbing = ref<number | null>(null);
const locationError = ref(false);

const orders = computed(() => pool.value?.list || []);
const radiusKm = computed(() => ((pool.value?.radiusM || 3000) / 1000).toFixed(0));

onShow(() => {
  if (!authState.token || authState.user?.role !== 'user') {
    uni.reLaunch({ url: '/pages/index/index' });
    return;
  }
  void load();
});

async function currentLocation() {
  const manual = getRiderViewLocation();
  try {
    const location = manual
      ? { lng: manual.lng, lat: manual.lat }
      : await adapter.getLocation();
    await reportLocation(location.lng, location.lat);
    locationError.value = false;
    return location;
  } catch (err) {
    locationError.value = true;
    throw err;
  }
}

/** 手动选择查看位置，订单池按该位置匹配附近订单 */
async function chooseViewLocation() {
  try {
    const picked = await adapter.chooseLocation();
    saveRiderViewLocation({
      lng: picked.lng,
      lat: picked.lat,
      name: picked.name,
      address: picked.address,
    });
    toastSuccess('已切换查看位置');
    await load();
  } catch (err) {
    toastError(err);
  }
}

function openLocationSetting() {
  uni.openSetting({
    success: () => void load(),
  });
}

async function load() {
  if (loading.value) return;
  loading.value = true;
  try {
    const location = await currentLocation();
    pool.value = await getOrderPool({
      ...(location || {}),
      sort: sort.value,
      page: 1,
      pageSize: 30,
    });
  } catch (err) {
    toastError(err);
  } finally {
    loading.value = false;
  }
}

function switchSort(value: SortValue) {
  if (value === sort.value) return;
  sort.value = value;
  void load();
}

function confirm(content: string): Promise<boolean> {
  return new Promise((resolve) => {
    uni.showModal({
      title: '确认抢单',
      content,
      success: (res) => resolve(res.confirm),
      fail: () => resolve(false),
    });
  });
}

async function onGrab(item: PoolOrder) {
  if (grabbing.value !== null) return;

  if (item.isOwn) {
    toastError(new Error('不能抢自己发布的订单'));
    return;
  }

  if (pool.value && !pool.value.eligible) {
    toastError(new Error(pool.value.reasons[0] || '暂不满足接单资格'));
    return;
  }

  const agreed = await confirm(
    `取件距离 ${(item.distanceM / 1000).toFixed(1)} 公里，预计收入 ¥${formatYuan(
      item.riderIncomeCents,
    )}，抢单成功后请尽快前往取件。`,
  );
  if (!agreed) return;

  grabbing.value = item.id;
  try {
    const location = await currentLocation();
    await grabOrder(item.id, location);
    toastSuccess('抢单成功');
    setTimeout(() => {
      uni.redirectTo({ url: `/packages/rider/pages/order/detail?id=${item.id}` });
    }, 400);
  } catch (err) {
    toastError(err);
    await load();
  } finally {
    grabbing.value = null;
  }
}
</script>

<style scoped>
.pool-page {
  padding-bottom: 40rpx;
}

.notice {
  padding: 24rpx 28rpx;
  border-radius: 16rpx;
  background: #fff5f5;
}

.notice-btn {
  margin-top: 20rpx;
  height: 64rpx;
  line-height: 64rpx;
  font-size: 26rpx;
}

.notice-ok {
  background: #eef7ee;
}

.notice-title {
  display: block;
  margin-bottom: 8rpx;
  color: #e5484d;
  font-size: 26rpx;
  font-weight: 500;
}

.notice-line {
  display: block;
  color: #4e5661;
  font-size: 24rpx;
  line-height: 38rpx;
}

.notice-ok .notice-line {
  color: #2f7d4f;
}

.tabs {
  display: flex;
  align-items: center;
  gap: 12rpx;
  margin-top: 24rpx;
  padding: 8rpx;
  border-radius: 40rpx;
  background: #ffffff;
  box-shadow: 0 6rpx 24rpx rgba(31, 35, 41, 0.04);
}

.tab {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  height: 64rpx;
  border-radius: 32rpx;
  color: #4e5661;
  font-size: 26rpx;
}

.tab.active {
  background: #fff1e6;
  color: #ff6a00;
  font-weight: 500;
}

.refresh {
  padding: 0 20rpx;
  color: #8a9099;
  font-size: 24rpx;
}

.order-card {
  margin-top: 24rpx;
}

.order-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.head-left {
  display: flex;
  align-items: center;
  gap: 12rpx;
}

.own-tag {
  padding: 4rpx 12rpx;
  border-radius: 8rpx;
  background: #f2f3f5;
  color: #8a9099;
  font-size: 20rpx;
}

.distance {
  padding: 6rpx 16rpx;
  border-radius: 8rpx;
  background: #e8f1fd;
  color: #1f7ae0;
  font-size: 22rpx;
}

.income {
  color: #ff6a00;
  font-size: 32rpx;
  font-weight: 600;
}

.route {
  margin-top: 20rpx;
}

.route-row {
  display: flex;
  align-items: center;
  margin-top: 10rpx;
}

.dot {
  width: 38rpx;
  height: 38rpx;
  margin-right: 14rpx;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #ffffff;
  font-size: 20rpx;
}

.dot-pickup {
  background: #ff6a00;
}

.dot-delivery {
  background: #1f7ae0;
}

.route-text {
  flex: 1;
  color: #1f2329;
  font-size: 26rpx;
}

.order-meta {
  display: flex;
  gap: 10rpx;
  margin-top: 16rpx;
  color: #8a9099;
  font-size: 24rpx;
}

.order-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 20rpx;
  padding-top: 20rpx;
  border-top: 1rpx solid #f0f1f3;
}

.order-no {
  color: #8a9099;
  font-size: 22rpx;
}

.grab-btn {
  padding: 0 36rpx;
  height: 64rpx;
  display: flex;
  align-items: center;
  border-radius: 32rpx;
  background: #ff6a00;
  color: #ffffff;
  font-size: 26rpx;
  font-weight: 500;
}

.grab-btn.disabled {
  background: #ffc7a3;
}

.empty-sub {
  display: block;
  margin-top: 12rpx;
  font-size: 24rpx;
}
</style>
