<template>
  <view class="page">
    <view class="search-bar">
      <input
        v-model="keyword"
        class="search-input"
        placeholder="搜索姓名或手机号"
        confirm-type="search"
        @confirm="search"
      />
      <view class="search-btn" @tap="search">搜索</view>
    </view>

    <view class="tabs">
      <text
        v-for="tab in tabs"
        :key="tab.key"
        class="tab"
        :class="{ active: status === tab.key }"
        @tap="switchStatus(tab.key)"
      >
        {{ tab.label }}
      </text>
    </view>

    <view v-if="loading && list.length === 0" class="empty">加载中…</view>
    <view v-else-if="list.length === 0" class="empty">暂无骑士</view>

    <view v-for="item in list" :key="item.id" class="card" @tap="goDetail(item.id)">
      <view class="head">
        <view class="head-left">
          <text class="name">{{ item.realName }}</text>
          <text class="status-tag" :class="item.certStatus">{{ certText[item.certStatus] || item.certStatus }}</text>
          <text v-if="isBanned(item)" class="status-tag banned">封禁中</text>
        </view>
        <text class="arrow">›</text>
      </view>
      <view class="info-row">
        <text class="info-label">手机号</text>
        <text class="info-value">{{ item.phone }}</text>
      </view>
      <view class="info-row">
        <text class="info-label">评分 / 完成单</text>
        <text class="info-value">{{ item.rating.toFixed(1) }} · {{ item.completedOrders }} 单</text>
      </view>
      <view class="info-row">
        <text class="info-label">违规次数</text>
        <text class="info-value" :class="{ warn: item.violationCount > 0 }">{{ item.violationCount }}</text>
      </view>
      <text v-if="item.bannedUntil && isBanned(item)" class="banned-until">
        封禁至 {{ formatDateTime(item.bannedUntil) }}
      </text>
    </view>

    <view v-if="hasMore && list.length > 0" class="load-more" @tap="loadMore">
      {{ loading ? '加载中…' : '加载更多' }}
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { onReachBottom, onShow } from '@dcloudio/uni-app';
import { AdminRider, listAdminRiders } from '@/api/admin';
import { authState } from '@/store/auth';
import { toastError } from '@/utils/feedback';
import { formatDateTime } from '@/utils/order';

type RiderStatus = 'all' | 'approved' | 'pending' | 'banned';

const tabs: { key: RiderStatus; label: string }[] = [
  { key: 'all', label: '全部' },
  { key: 'approved', label: '已认证' },
  { key: 'pending', label: '待审核' },
  { key: 'banned', label: '封禁中' },
];

const certText: Record<string, string> = {
  pending: '待审核',
  approved: '已认证',
  rejected: '已驳回',
};

const keyword = ref('');
const status = ref<RiderStatus>('all');
const list = ref<AdminRider[]>([]);
const page = ref(1);
const pageSize = 20;
const loading = ref(false);
const hasMore = ref(false);

onShow(() => {
  if (!authState.token || authState.user?.role !== 'admin') {
    uni.reLaunch({ url: '/pages/index/index' });
    return;
  }
  void load(true);
});

onReachBottom(() => {
  if (hasMore.value) void load(false);
});

function isBanned(item: AdminRider) {
  return !!item.bannedUntil && new Date(item.bannedUntil).getTime() > Date.now();
}

async function load(reset: boolean) {
  if (loading.value) return;
  loading.value = true;
  if (reset) {
    page.value = 1;
    list.value = [];
  }
  try {
    const result = await listAdminRiders({
      keyword: keyword.value.trim() || undefined,
      status: status.value,
      page: page.value,
      pageSize,
    });
    list.value = reset ? result.list : [...list.value, ...result.list];
    hasMore.value = list.value.length < result.total;
  } catch (err) {
    toastError(err);
  } finally {
    loading.value = false;
  }
}

function loadMore() {
  if (!hasMore.value || loading.value) return;
  page.value += 1;
  void load(false);
}

function search() {
  void load(true);
}

function switchStatus(key: RiderStatus) {
  if (status.value === key) return;
  status.value = key;
  void load(true);
}

function goDetail(id: number) {
  uni.navigateTo({ url: `/packages/admin/pages/riders/detail?id=${id}` });
}
</script>

<style scoped>
.search-bar {
  display: flex;
  gap: 16rpx;
  margin-bottom: 20rpx;
}

.search-input {
  flex: 1;
  height: 76rpx;
  padding: 0 24rpx;
  border-radius: 38rpx;
  background: #f5f6f8;
  font-size: 26rpx;
}

.search-btn {
  padding: 0 28rpx;
  height: 76rpx;
  line-height: 76rpx;
  border-radius: 38rpx;
  background: #ff6a00;
  color: #fff;
  font-size: 26rpx;
}

.tabs {
  display: flex;
  margin-bottom: 20rpx;
  padding: 8rpx;
  border-radius: 16rpx;
  background: #fff;
}

.tab {
  flex: 1;
  padding: 16rpx 0;
  text-align: center;
  font-size: 26rpx;
  color: #6b7280;
  border-radius: 12rpx;
}

.tab.active {
  background: #fff1e6;
  color: #ff6a00;
  font-weight: 600;
}

.head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.head-left {
  display: flex;
  align-items: center;
  gap: 12rpx;
}

.name {
  color: #1f2329;
  font-size: 30rpx;
  font-weight: 600;
}

.status-tag {
  padding: 4rpx 14rpx;
  border-radius: 18rpx;
  background: #f5f6f8;
  color: #6b7280;
  font-size: 20rpx;
}

.status-tag.approved {
  background: #e8f7ee;
  color: #2f9e5f;
}

.status-tag.pending {
  background: #fff6e5;
  color: #d48806;
}

.status-tag.banned {
  background: #fdecec;
  color: #e5484d;
}

.arrow {
  color: #c0c4cc;
  font-size: 32rpx;
}

.info-row {
  display: flex;
  justify-content: space-between;
  margin-top: 12rpx;
}

.info-label {
  color: #8a9099;
  font-size: 24rpx;
}

.info-value {
  color: #1f2329;
  font-size: 24rpx;
}

.info-value.warn {
  color: #e5484d;
}

.banned-until {
  display: block;
  margin-top: 12rpx;
  color: #e5484d;
  font-size: 22rpx;
}

.load-more {
  padding: 24rpx 0;
  text-align: center;
  color: #8a9099;
  font-size: 24rpx;
}
</style>
