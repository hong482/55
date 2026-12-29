<template>
  <view class="page">
    <view class="hero-card">
      <text class="hero-title">{{ authState.user?.nickname || '管理工作台' }}</text>
      <text class="hero-desc">管理员身份已通过账号登录，可审核骑士实名认证</text>
    </view>

    <view class="card">
      <view class="row" @tap="goDashboard">
        <view>
          <text class="row-title">数据看板</text>
          <text class="row-sub">今日订单、成交额、运力与近 7 日趋势</text>
        </view>
        <text class="row-arrow">›</text>
      </view>
      <view class="row" @tap="goRiders">
        <view>
          <text class="row-title">骑士认证审核</text>
          <text class="row-sub">查看待审核资料，通过或驳回</text>
        </view>
        <view class="row-right">
          <text v-if="todos.pendingCerts" class="badge">{{ todos.pendingCerts }}</text>
          <text class="row-arrow">›</text>
        </view>
      </view>
      <view class="row" @tap="goRiderManage">
        <view>
          <text class="row-title">骑士管理</text>
          <text class="row-sub">检索骑士、违规记录与封禁处罚</text>
        </view>
        <text class="row-arrow">›</text>
      </view>
      <view class="row" @tap="goPricing">
        <view>
          <text class="row-title">计价配置</text>
          <text class="row-sub">新增生效版本，查看历史参数</text>
        </view>
        <text class="row-arrow">›</text>
      </view>
      <view class="row" @tap="goExceptions">
        <view>
          <text class="row-title">异常与申诉处理</text>
          <text class="row-sub">升级工单、退款与仲裁处置</text>
        </view>
        <view class="row-right">
          <text v-if="todos.appealPending" class="badge">{{ todos.appealPending }}</text>
          <text class="row-arrow">›</text>
        </view>
      </view>
    </view>

    <view class="card">
      <text class="section-title">今日待办</text>
      <view class="todo-grid">
        <view class="todo-item">
          <text class="todo-num">{{ todos.pendingCerts }}</text>
          <text class="muted">待审认证</text>
        </view>
        <view class="todo-item">
          <text class="todo-num">{{ todos.appealPending }}</text>
          <text class="muted">申诉待处理</text>
        </view>
        <view class="todo-item">
          <text class="todo-num">{{ todos.timeoutAccept + todos.timeoutDeliver }}</text>
          <text class="muted">超时订单</text>
        </view>
        <view class="todo-item">
          <text class="todo-num">{{ todos.badReviews }}</text>
          <text class="muted">差评工单</text>
        </view>
      </view>
    </view>

    <view class="btn-ghost" @tap="switchRole">切换角色</view>
    <view class="btn-ghost" @tap="logout">退出登录</view>
  </view>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { onShow } from '@dcloudio/uni-app';
import { getAdminDashboard } from '@/api/admin';
import { authState, clearSession } from '@/store/auth';

const todos = ref({
  pendingCerts: 0,
  appealPending: 0,
  escalated: 0,
  timeoutAccept: 0,
  timeoutDeliver: 0,
  riderCancelToday: 0,
  badReviews: 0,
});

onShow(() => {
  if (!authState.token || authState.user?.role !== 'admin') {
    uni.reLaunch({ url: '/pages/index/index' });
    return;
  }
  void loadTodos();
});

async function loadTodos() {
  try {
    const dashboard = await getAdminDashboard();
    todos.value = dashboard.todos;
  } catch {
    // 待办加载失败不阻塞入口
  }
}

function switchRole() {
  uni.reLaunch({ url: '/pages/index/index' });
}

function goRiders() {
  uni.navigateTo({ url: '/packages/admin/pages/riders/index' });
}

function goDashboard() {
  uni.navigateTo({ url: '/packages/admin/pages/dashboard/index' });
}

function goPricing() {
  uni.navigateTo({ url: '/packages/admin/pages/pricing/index' });
}

function goRiderManage() {
  uni.navigateTo({ url: '/packages/admin/pages/riders/list' });
}

function goExceptions() {
  uni.navigateTo({ url: '/packages/cs/pages/index/index' });
}

function logout() {
  uni.showModal({
    title: '退出登录',
    content: '确定退出管理工作台吗？',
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
.row-right {
  display: flex;
  align-items: center;
  gap: 12rpx;
}

.badge {
  min-width: 36rpx;
  padding: 0 10rpx;
  height: 36rpx;
  line-height: 36rpx;
  border-radius: 18rpx;
  background: #ffe4d1;
  color: #ff6a00;
  font-size: 22rpx;
  text-align: center;
}

.todo-grid {
  display: flex;
  margin-top: 20rpx;
}

.todo-item {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8rpx;
}

.todo-num {
  color: #ff6a00;
  font-size: 40rpx;
  font-weight: 600;
}
</style>
