<template>
  <view class="page">
    <view class="hero-card">
      <text class="hero-title">{{ authState.user?.nickname || '客服工作台' }}</text>
      <text class="hero-desc">异常订单与申诉统一在此处置，处置动作全程留痕</text>
    </view>

    <view class="card">
      <view class="section-head">
        <text class="section-title">今日待办</text>
        <text class="muted" @tap="load">刷新</text>
      </view>
      <view class="todo-grid">
        <view
          v-for="item in todoCards"
          :key="item.key"
          class="todo-item"
          :class="{ 'todo-warn': item.count > 0 }"
          @tap="go(item.url)"
        >
          <text class="todo-count">{{ item.count }}</text>
          <text class="todo-label">{{ item.label }}</text>
        </view>
      </view>
    </view>

    <view class="card">
      <text class="section-title">工作入口</text>
      <view class="entry-row" @tap="go('/packages/cs/pages/orders/index')">
        <text class="entry-title">订单检索</text>
        <text class="entry-desc">按订单号、手机号、状态、日期查询并处置</text>
      </view>
      <view class="entry-row" @tap="go('/packages/cs/pages/tickets/index')">
        <text class="entry-title">申诉与投诉</text>
        <text class="entry-desc">查看用户申诉、系统差评待办并裁定</text>
      </view>
    </view>

    <view class="btn-ghost" @tap="logout">退出登录</view>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { onShow } from '@dcloudio/uni-app';
import { CsTodo, getCsTodos } from '@/api/cs';
import { authState, clearSession } from '@/store/auth';
import { toastError } from '@/utils/feedback';

const todos = ref<CsTodo | null>(null);

const todoCards = computed(() => [
  {
    key: 'appeal',
    label: '申诉待响应',
    count: todos.value?.appealPending || 0,
    url: '/packages/cs/pages/tickets/index?type=appeal&status=active',
  },
  {
    key: 'escalated',
    label: '已升级工单',
    count: todos.value?.escalated || 0,
    url: '/packages/cs/pages/tickets/index?status=escalated',
  },
  {
    key: 'accept',
    label: '接单超 60 分钟',
    count: todos.value?.timeoutAccept || 0,
    url: '/packages/cs/pages/orders/index?timeout=accept',
  },
  {
    key: 'deliver',
    label: '送达超 90 分钟',
    count: todos.value?.timeoutDeliver || 0,
    url: '/packages/cs/pages/orders/index?timeout=deliver',
  },
  {
    key: 'riderCancel',
    label: '今日骑士取消',
    count: todos.value?.riderCancelToday || 0,
    url: '/packages/cs/pages/orders/index?riderCancel=1',
  },
  {
    key: 'badReview',
    label: '差评待处理',
    count: todos.value?.badReviews || 0,
    url: '/packages/cs/pages/tickets/index?type=complaint&status=open',
  },
]);

onShow(() => {
  if (!authState.token || !['cs', 'admin'].includes(authState.user?.role || '')) {
    uni.reLaunch({ url: '/pages/index/index' });
    return;
  }
  void load();
});

async function load() {
  try {
    todos.value = await getCsTodos();
  } catch (err) {
    toastError(err);
  }
}

function go(url: string) {
  uni.navigateTo({ url });
}

function logout() {
  uni.showModal({
    title: '退出登录',
    content: '确定退出客服工作台吗？',
    confirmColor: '#ff6a00',
    success: (res) => {
      if (!res.confirm) return;
      clearSession();
      uni.reLaunch({ url: '/pages/index/index' });
    },
  });
}
</script>

<style scoped>
.hero-card {
  padding: 40rpx 32rpx;
  border-radius: 24rpx;
  background: linear-gradient(135deg, #1f7ae0 0%, #155bb5 100%);
  color: #ffffff;
}

.hero-title {
  display: block;
  font-size: 38rpx;
  font-weight: 600;
}

.hero-desc {
  display: block;
  margin-top: 12rpx;
  font-size: 24rpx;
  opacity: 0.85;
}

.section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.section-head .section-title {
  margin-bottom: 0;
}

.todo-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 20rpx;
  margin-top: 24rpx;
}

.todo-item {
  width: calc(33.33% - 14rpx);
  padding: 24rpx 12rpx;
  border-radius: 16rpx;
  background: #f7f8fa;
  display: flex;
  flex-direction: column;
  align-items: center;
}

.todo-item.todo-warn {
  background: #fff4e5;
}

.todo-count {
  font-size: 40rpx;
  font-weight: 600;
  color: #1f2329;
}

.todo-warn .todo-count {
  color: #d97706;
}

.todo-label {
  margin-top: 8rpx;
  font-size: 22rpx;
  color: #6b7280;
  text-align: center;
}

.entry-row {
  padding: 24rpx 0;
  border-bottom: 1rpx solid #f0f1f3;
}

.entry-row:last-child {
  border-bottom: none;
}

.entry-title {
  display: block;
  font-size: 28rpx;
  color: #1f2329;
}

.entry-desc {
  display: block;
  margin-top: 8rpx;
  font-size: 22rpx;
  color: #8a9099;
}
</style>
