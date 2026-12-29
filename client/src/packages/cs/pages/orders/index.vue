<template>
  <view class="page list-page">
    <view class="card filter-card">
      <view class="search-row">
        <input
          v-model="keyword"
          class="search-input"
          placeholder="订单号或手机号"
          confirm-type="search"
          @confirm="reload"
        />
        <view class="search-btn" @tap="reload">查询</view>
      </view>

      <scroll-view scroll-x class="chips-scroll">
        <view class="chips">
          <text
            v-for="item in statusOptions"
            :key="item.value"
            class="chip"
            :class="{ active: status === item.value }"
            @tap="selectStatus(item.value)"
          >
            {{ item.label }}
          </text>
        </view>
      </scroll-view>

      <view class="date-row">
        <picker mode="date" :value="dateFrom" @change="onDateFrom">
          <text class="date-text">{{ dateFrom || '开始日期' }}</text>
        </picker>
        <text class="date-sep">至</text>
        <picker mode="date" :value="dateTo" @change="onDateTo">
          <text class="date-text">{{ dateTo || '结束日期' }}</text>
        </picker>
        <text class="date-clear" @tap="clearDates">清除</text>
      </view>

      <view v-if="activeFilterText" class="active-filter">
        <text>{{ activeFilterText }}</text>
        <text class="clear-filter" @tap="clearSpecialFilter">清除</text>
      </view>
    </view>

    <view v-if="loading && list.length === 0" class="empty">加载中…</view>
    <view v-else-if="list.length === 0" class="empty">没有符合条件的订单</view>

    <view v-else>
      <view v-for="item in list" :key="item.id" class="card order-card" @tap="goDetail(item.id)">
        <view class="order-head">
          <text class="order-no">{{ item.orderNo }}</text>
          <text class="status">{{ ORDER_STATUS_TEXT[item.status] || item.status }}</text>
        </view>
        <view class="route">
          <text class="route-line">取 {{ item.pickup.address }} · {{ item.pickup.name }}</text>
          <text class="route-line">送 {{ item.delivery.address }} · {{ item.delivery.name }}</text>
        </view>
        <view class="order-foot">
          <text class="order-meta">
            {{ formatDateTime(item.createdAt) }}
            <text v-if="item.user"> · {{ item.user.nickname || item.user.phone }}</text>
          </text>
          <text class="amount">¥{{ formatYuan(item.totalCents) }}</text>
        </view>
      </view>
      <view class="load-more">{{ loading ? '加载中…' : hasMore ? '上拉加载更多' : '没有更多了' }}</view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { onLoad, onReachBottom } from '@dcloudio/uni-app';
import { CsOrderListItem, searchCsOrders } from '@/api/cs';
import { authState } from '@/store/auth';
import { toastError } from '@/utils/feedback';
import { formatDateTime, formatYuan, ORDER_STATUS_TEXT } from '@/utils/order';

const STATUS_OPTIONS = [
  { label: '全部', value: '' },
  { label: '待接单', value: 'PENDING_ACCEPT' },
  { label: '已接单', value: 'ACCEPTED' },
  { label: '已取件', value: 'PICKED_UP' },
  { label: '已送达', value: 'DELIVERED' },
  { label: '已完成', value: 'COMPLETED' },
  { label: '已退款', value: 'REFUNDED' },
  { label: '仲裁中', value: 'ARBITRATING' },
];

const statusOptions = STATUS_OPTIONS;
const keyword = ref('');
const status = ref('');
const dateFrom = ref('');
const dateTo = ref('');
const timeout = ref<'accept' | 'deliver' | ''>('');
const riderCancel = ref(false);
const list = ref<CsOrderListItem[]>([]);
const total = ref(0);
const page = ref(1);
const hasMore = ref(true);
const loading = ref(false);

const activeFilterText = computed(() => {
  if (timeout.value === 'accept') return '筛选：接单超 60 分钟';
  if (timeout.value === 'deliver') return '筛选：送达超 90 分钟';
  if (riderCancel.value) return '筛选：今日骑士取消';
  return '';
});

onLoad((options) => {
  if (!authState.token || !['cs', 'admin'].includes(authState.user?.role || '')) {
    uni.reLaunch({ url: '/pages/index/index' });
    return;
  }
  if (options?.timeout === 'accept' || options?.timeout === 'deliver') {
    timeout.value = options.timeout;
  }
  if (options?.riderCancel === '1') riderCancel.value = true;
  if (options?.status) status.value = options.status;
  if (options?.phone) keyword.value = options.phone;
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
    const isPhone = /^1[3-9]\d{9}$/.test(keyword.value.trim());
    const res = await searchCsOrders({
      orderNo: keyword.value.trim() && !isPhone ? keyword.value.trim() : undefined,
      phone: isPhone ? keyword.value.trim() : undefined,
      status: status.value || undefined,
      dateFrom: dateFrom.value || undefined,
      dateTo: dateTo.value || undefined,
      timeout: timeout.value || undefined,
      riderCancel: riderCancel.value ? '1' : undefined,
      page: page.value,
      pageSize: 15,
    });
    list.value = reset ? res.list : [...list.value, ...res.list];
    total.value = res.total;
    hasMore.value = list.value.length < res.total;
    page.value += 1;
  } catch (err) {
    toastError(err);
  } finally {
    loading.value = false;
  }
}

function reload() {
  void load(true);
}

function selectStatus(value: string) {
  status.value = value;
  reload();
}

function onDateFrom(e: { detail: { value: string } }) {
  dateFrom.value = e.detail.value;
  reload();
}

function onDateTo(e: { detail: { value: string } }) {
  dateTo.value = e.detail.value;
  reload();
}

function clearDates() {
  dateFrom.value = '';
  dateTo.value = '';
  reload();
}

function clearSpecialFilter() {
  timeout.value = '';
  riderCancel.value = false;
  reload();
}

function goDetail(id: number) {
  uni.navigateTo({ url: `/packages/cs/pages/order/detail?id=${id}` });
}
</script>

<style scoped>
.list-page {
  padding-bottom: 40rpx;
}

.search-row {
  display: flex;
  align-items: center;
  gap: 16rpx;
}

.search-input {
  flex: 1;
  height: 72rpx;
  padding: 0 24rpx;
  border-radius: 36rpx;
  background: #f5f6f8;
  font-size: 26rpx;
}

.search-btn {
  padding: 0 28rpx;
  height: 72rpx;
  line-height: 72rpx;
  border-radius: 36rpx;
  background: #1f7ae0;
  color: #ffffff;
  font-size: 26rpx;
}

.chips-scroll {
  margin-top: 20rpx;
  white-space: nowrap;
}

.chips {
  display: inline-flex;
  gap: 12rpx;
}

.chip {
  padding: 10rpx 24rpx;
  border-radius: 28rpx;
  background: #f5f6f8;
  color: #4e5661;
  font-size: 24rpx;
}

.chip.active {
  background: #e8f1fd;
  color: #1f7ae0;
  font-weight: 500;
}

.date-row {
  display: flex;
  align-items: center;
  gap: 16rpx;
  margin-top: 20rpx;
  font-size: 24rpx;
  color: #4e5661;
}

.date-text {
  padding: 10rpx 20rpx;
  border-radius: 12rpx;
  background: #f5f6f8;
}

.date-sep {
  color: #8a9099;
}

.date-clear {
  margin-left: auto;
  color: #1f7ae0;
}

.active-filter {
  margin-top: 20rpx;
  padding: 12rpx 20rpx;
  border-radius: 12rpx;
  background: #fff4e5;
  color: #d97706;
  font-size: 24rpx;
  display: flex;
  justify-content: space-between;
}

.clear-filter {
  color: #d97706;
  text-decoration: underline;
}

.order-card {
  margin-top: 20rpx;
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
  background: #e8f1fd;
  color: #1f7ae0;
  font-size: 22rpx;
}

.route {
  margin-top: 16rpx;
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
  margin-top: 16rpx;
  padding-top: 16rpx;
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
</style>
