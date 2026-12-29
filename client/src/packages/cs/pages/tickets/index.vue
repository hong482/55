<template>
  <view class="page list-page">
    <view class="card filter-card">
      <scroll-view scroll-x class="chips-scroll">
        <view class="chips">
          <text
            v-for="item in typeOptions"
            :key="item.value"
            class="chip"
            :class="{ active: type === item.value }"
            @tap="selectType(item.value)"
          >
            {{ item.label }}
          </text>
        </view>
      </scroll-view>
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
    </view>

    <view v-if="loading && list.length === 0" class="empty">加载中…</view>
    <view v-else-if="list.length === 0" class="empty">暂无工单</view>

    <view v-else>
      <view v-for="item in list" :key="item.id" class="card ticket-card" @tap="goDetail(item.id)">
        <view class="ticket-head">
          <text class="ticket-type">{{ item.type === 'appeal' ? '申诉' : '差评投诉' }}</text>
          <text class="ticket-status" :class="statusClass(item.status)">
            {{ APPEAL_STATUS_TEXT[item.status] || item.status }}
          </text>
        </view>
        <text class="ticket-desc">{{ item.description }}</text>
        <view class="ticket-foot">
          <text class="ticket-meta">
            {{ item.order?.orderNo || '订单已删除' }} · {{ formatDateTime(item.createdAt) }}
          </text>
          <text class="ticket-amount">
            {{ item.order ? `¥${formatYuan(item.order.totalCents)}` : '' }}
          </text>
        </view>
      </view>
      <view class="load-more">{{ loading ? '加载中…' : hasMore ? '上拉加载更多' : '没有更多了' }}</view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { onLoad, onReachBottom } from '@dcloudio/uni-app';
import { CsTicket, listCsTickets } from '@/api/cs';
import { authState } from '@/store/auth';
import { toastError } from '@/utils/feedback';
import { APPEAL_STATUS_TEXT, formatDateTime, formatYuan } from '@/utils/order';

const TYPE_OPTIONS = [
  { label: '全部类型', value: '' },
  { label: '用户申诉', value: 'appeal' },
  { label: '差评投诉', value: 'complaint' },
] as const;

const STATUS_OPTIONS = [
  { label: '全部状态', value: '' },
  { label: '待处理', value: 'active' },
  { label: '已升级', value: 'escalated' },
  { label: '已处理', value: 'resolved' },
] as const;

const typeOptions = TYPE_OPTIONS;
const statusOptions = STATUS_OPTIONS;
const type = ref<'' | 'appeal' | 'complaint'>('');
const status = ref<'' | 'open' | 'processing' | 'resolved' | 'escalated' | 'active'>('');
const list = ref<CsTicket[]>([]);
const page = ref(1);
const hasMore = ref(true);
const loading = ref(false);

onLoad((options) => {
  if (!authState.token || !['cs', 'admin'].includes(authState.user?.role || '')) {
    uni.reLaunch({ url: '/pages/index/index' });
    return;
  }
  if (options?.type === 'appeal' || options?.type === 'complaint') type.value = options.type;
  if (
    options?.status === 'open' ||
    options?.status === 'processing' ||
    options?.status === 'resolved' ||
    options?.status === 'escalated' ||
    options?.status === 'active'
  ) {
    status.value = options.status;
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
    const res = await listCsTickets({
      type: type.value || undefined,
      status: status.value || undefined,
      page: page.value,
      pageSize: 15,
    });
    list.value = reset ? res.list : [...list.value, ...res.list];
    hasMore.value = list.value.length < res.total;
    page.value += 1;
  } catch (err) {
    toastError(err);
  } finally {
    loading.value = false;
  }
}

function selectType(value: '' | 'appeal' | 'complaint') {
  type.value = value;
  void load(true);
}

function selectStatus(value: '' | 'open' | 'processing' | 'resolved' | 'escalated' | 'active') {
  status.value = value;
  void load(true);
}

function statusClass(value: string) {
  return `status-${value}`;
}

function goDetail(id: number) {
  uni.navigateTo({ url: `/packages/cs/pages/ticket/detail?id=${id}` });
}
</script>

<style scoped>
.list-page {
  padding-bottom: 40rpx;
}

.chips-scroll {
  margin-top: 12rpx;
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

.ticket-card {
  margin-top: 20rpx;
}

.ticket-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.ticket-type {
  font-size: 28rpx;
  font-weight: 500;
  color: #1f2329;
}

.ticket-status {
  padding: 6rpx 16rpx;
  border-radius: 8rpx;
  font-size: 22rpx;
}

.status-open,
.status-processing {
  background: #fff4e5;
  color: #d97706;
}

.status-escalated {
  background: #fdecec;
  color: #cf3f3f;
}

.status-resolved {
  background: #e7f6ee;
  color: #2f9e5f;
}

.ticket-desc {
  display: block;
  margin-top: 12rpx;
  color: #4e5661;
  font-size: 26rpx;
  line-height: 38rpx;
}

.ticket-foot {
  display: flex;
  justify-content: space-between;
  margin-top: 16rpx;
  padding-top: 16rpx;
  border-top: 1rpx solid #f0f1f3;
}

.ticket-meta {
  color: #8a9099;
  font-size: 22rpx;
}

.ticket-amount {
  color: #ff6a00;
  font-size: 24rpx;
}

.load-more {
  padding: 32rpx 0;
  text-align: center;
  color: #8a9099;
  font-size: 24rpx;
}
</style>
