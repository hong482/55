<template>
  <view class="page list-page">
    <scroll-view scroll-x class="tabs-scroll">
      <view class="tabs">
        <view
          v-for="tab in tabs"
          :key="tab.value"
          class="tab"
          :class="{ active: activeStatus === tab.value }"
          @tap="switchTab(tab.value)"
        >
          {{ tab.label }}
        </view>
      </view>
    </scroll-view>

    <view v-if="loading && orders.length === 0" class="empty">加载中…</view>

    <view v-else-if="orders.length === 0" class="empty">
      <text>暂无订单</text>
      <text class="empty-sub">发起一笔跑腿，体验计价与模拟支付</text>
      <view class="btn-primary empty-btn" @tap="goCreate">立即下单</view>
    </view>

    <view v-else>
      <view v-for="item in orders" :key="item.id" class="card order-card" @tap="goDetail(item.id)">
        <view class="order-head">
          <text class="order-no">{{ item.orderNo }}</text>
          <text class="status" :class="statusClass(item.status)">
            {{ ORDER_STATUS_TEXT[item.status] || item.status }}
          </text>
        </view>
        <view class="route">
          <text class="route-line">取 {{ item.pickup.address }}</text>
          <text class="route-line">送 {{ item.delivery.address }}</text>
        </view>
        <view class="order-foot">
          <text class="order-meta">{{ formatDateTime(item.createdAt) }} · {{ distanceKmLabel(item.distanceM) }}</text>
          <text class="amount">¥{{ formatYuan(item.totalCents) }}</text>
        </view>
      </view>

      <view class="load-more">
        {{ loading ? '加载中…' : hasMore ? '上拉加载更多' : '没有更多了' }}
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { onReachBottom, onShow } from '@dcloudio/uni-app';
import { listOrders, OrderItem } from '@/api/order';
import { authState } from '@/store/auth';
import { toastError } from '@/utils/feedback';
import { distanceKmLabel, formatDateTime, formatYuan, ORDER_STATUS_TEXT } from '@/utils/order';

const tabs = [
  { label: '全部', value: '' },
  { label: '待支付', value: 'PENDING_PAYMENT' },
  { label: '待接单', value: 'PENDING_ACCEPT' },
  { label: '已完成', value: 'COMPLETED' },
  { label: '退款/仲裁', value: 'REFUNDING,REFUNDED,REFUND_FAILED,ARBITRATING' },
  { label: '已取消', value: 'CANCELLED' },
];

const activeStatus = ref('');
const orders = ref<OrderItem[]>([]);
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
    orders.value = [];
    page.value = 1;
    hasMore.value = true;
  }
  if (!hasMore.value) return;

  loading.value = true;
  try {
    const res = await listOrders({
      status: activeStatus.value || undefined,
      page: page.value,
      pageSize: 10,
    });
    orders.value = reset ? res.list : [...orders.value, ...res.list];
    hasMore.value = orders.value.length < res.total;
    page.value += 1;
  } catch (err) {
    toastError(err);
  } finally {
    loading.value = false;
  }
}

function switchTab(value: string) {
  if (value === activeStatus.value) return;
  activeStatus.value = value;
  void load(true);
}

function statusClass(status: string) {
  return `status-${status.toLowerCase().replace(/_/g, '-')}`;
}

function goDetail(id: number) {
  uni.navigateTo({ url: `/packages/user/pages/order/detail?id=${id}` });
}

function goCreate() {
  uni.navigateTo({ url: '/packages/user/pages/order/create' });
}
</script>

<style scoped>
.list-page {
  padding-bottom: 40rpx;
}

.tabs-scroll {
  white-space: nowrap;
}

.tabs {
  display: inline-flex;
  gap: 12rpx;
  padding: 8rpx;
  border-radius: 40rpx;
  background: #ffffff;
  box-shadow: 0 6rpx 24rpx rgba(31, 35, 41, 0.04);
}

.tab {
  flex: none;
  padding: 0 26rpx;
  height: 68rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 34rpx;
  color: #4e5661;
  font-size: 26rpx;
}

.tab.active {
  background: #fff1e6;
  color: #ff6a00;
  font-weight: 500;
}

.order-card {
  margin-top: 24rpx;
}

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
  font-size: 22rpx;
}

.status-pending-payment {
  background: #fff1e6;
  color: #ff6a00;
}

.status-pending-accept {
  background: #e8f1fd;
  color: #1f7ae0;
}

.status-cancelled {
  background: #f0f1f3;
  color: #6b7280;
}

.status-accepted,
.status-picked-up,
.status-delivered {
  background: #e8f1fd;
  color: #1f7ae0;
}

.status-completed {
  background: #e7f6ee;
  color: #2f9e5f;
}

.status-refunded {
  background: #f0f1f3;
  color: #6b7280;
}

.status-refunding,
.status-arbitrating {
  background: #fff4e5;
  color: #d97706;
}

.status-refund-failed {
  background: #fdecec;
  color: #cf3f3f;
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

.amount {
  color: #ff6a00;
  font-size: 30rpx;
  font-weight: 600;
}

.load-more {
  padding: 32rpx 0;
  text-align: center;
  color: #8a9099;
  font-size: 24rpx;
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
