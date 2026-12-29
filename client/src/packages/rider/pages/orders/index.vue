<template>
  <view class="page">
    <view v-if="loading && orders.length === 0" class="empty">加载中…</view>

    <view v-else-if="orders.length === 0" class="empty">
      <text>暂无进行中的订单</text>
      <text class="empty-sub">去附近订单池抢一单吧</text>
      <view class="btn-primary empty-btn" @tap="goPool">去抢单</view>
    </view>

    <view v-else>
      <view v-for="item in orders" :key="item.id" class="card" @tap="goDetail(item.id)">
        <view class="order-head">
          <text class="order-no">{{ item.orderNo }}</text>
          <text class="status" :class="`status-${item.status.toLowerCase()}`">
            {{ ORDER_STATUS_TEXT[item.status] || item.status }}
          </text>
        </view>
        <view class="route">
          <text class="route-line">取 {{ item.pickup.address }}</text>
          <text class="route-line">送 {{ item.delivery.address }}</text>
        </view>
        <view class="order-foot">
          <text class="order-meta">{{ distanceKmLabel(item.distanceM) }}</text>
          <text class="link">{{ item.status === 'ACCEPTED' ? '去取件' : item.status === 'PICKED_UP' ? '继续配送' : '待用户确认' }} ›</text>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { onShow } from '@dcloudio/uni-app';
import { listActiveRiderOrders, RiderOrder } from '@/api/rider';
import { authState } from '@/store/auth';
import { toastError } from '@/utils/feedback';
import { distanceKmLabel, ORDER_STATUS_TEXT } from '@/utils/order';

const orders = ref<RiderOrder[]>([]);
const loading = ref(false);

onShow(() => {
  if (!authState.token || authState.user?.role !== 'user') {
    uni.reLaunch({ url: '/pages/index/index' });
    return;
  }
  void load();
});

async function load() {
  loading.value = true;
  try {
    const res = await listActiveRiderOrders();
    orders.value = res.list;
  } catch (err) {
    toastError(err);
  } finally {
    loading.value = false;
  }
}

function goDetail(id: number) {
  uni.navigateTo({ url: `/packages/rider/pages/order/detail?id=${id}` });
}

function goPool() {
  uni.redirectTo({ url: '/packages/rider/pages/pool/index' });
}
</script>

<style scoped>
.order-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.order-no {
  color: #8a9099;
  font-size: 24rpx;
}

.status {
  padding: 6rpx 16rpx;
  border-radius: 8rpx;
  background: #fff1e6;
  color: #ff6a00;
  font-size: 22rpx;
}

.status-picked_up {
  background: #e8f1fd;
  color: #1f7ae0;
}

.route {
  margin-top: 20rpx;
}

.route-line {
  display: block;
  color: #1f2329;
  font-size: 26rpx;
  line-height: 40rpx;
}

.order-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 20rpx;
  padding-top: 20rpx;
  border-top: 1rpx solid #f0f1f3;
}

.order-meta {
  color: #8a9099;
  font-size: 24rpx;
}

.link {
  color: #ff6a00;
  font-size: 26rpx;
}

.empty-sub {
  display: block;
  margin-top: 12rpx;
  font-size: 24rpx;
}

.empty-btn {
  width: 320rpx;
  margin: 32rpx auto 0;
}
</style>
