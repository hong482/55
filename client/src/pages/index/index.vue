<template>
  <view class="launch" :style="{ paddingTop: statusBarHeight + 24 + 'px' }">
    <view class="launch-head">
      <text class="launch-title">同城跑腿</text>
      <text class="launch-sub">代取 · 代送 · 同城一小时达</text>
    </view>

    <view class="role-list">
      <view
        v-for="role in roles"
        :key="role.key"
        class="role-card"
        @tap="enter(role.key)"
      >
        <view class="role-mark" :style="{ background: role.color }">{{ role.mark }}</view>
        <view class="role-body">
          <text class="role-name">{{ role.name }}</text>
          <text class="role-desc">{{ role.desc }}</text>
        </view>
        <text class="role-arrow">›</text>
      </view>
    </view>

    <view class="launch-foot">
      <text class="foot-text">{{ footerText }}</text>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { activateRole, authState, hasSession } from '@/store/auth';

type RoleKey = 'user' | 'rider' | 'cs' | 'admin';

interface RoleEntry {
  key: RoleKey;
  mark: string;
  name: string;
  desc: string;
  color: string;
}

const statusBarHeight = uni.getSystemInfoSync().statusBarHeight || 20;

const roles: RoleEntry[] = [
  { key: 'user', mark: '用', name: '我要跑腿', desc: '下单、支付、查看订单', color: '#ff6a00' },
  { key: 'rider', mark: '骑', name: '骑士接单', desc: '认证、抢单、配送', color: '#2f6bff' },
  { key: 'cs', mark: '客', name: '客服工作台', desc: '处理异常与工单', color: '#12b886' },
  { key: 'admin', mark: '管', name: '管理工作台', desc: '配置计价与审核', color: '#7c5cff' },
];

const footerText = computed(() => {
  const user = authState.user;
  if (!user) return '用户与骑士使用手机号登录，客服与管理员使用工作台账号登录';
  if (authState.role === 'workbench') return `当前工作台身份：${user.nickname || user.role}`;
  const roleName = authState.role === 'rider' ? '骑士端' : '用户端';
  return `当前身份：${roleName} · ${user.nickname || user.phone || '跑腿用户'}`;
});

function goHome(role: RoleKey) {
  const target =
    role === 'user'
      ? '/packages/user/pages/home/index'
      : role === 'rider'
        ? '/packages/rider/pages/index/index'
        : role === 'cs'
          ? '/packages/cs/pages/index/index'
          : '/packages/admin/pages/index/index';
  uni.reLaunch({ url: target });
}

async function enter(role: RoleKey) {
  const authRole = role === 'user' || role === 'rider' ? role : 'workbench';

  if (hasSession(authRole)) {
    activateRole(authRole);
    // 工作台会话需与所选身份一致（客服/管理员不能互相进入）
    const matched = role === 'cs' || role === 'admin' ? authState.user?.role === role : true;
    if (matched) {
      goHome(role);
      return;
    }
  }

  const loginUrl =
    role === 'user' || role === 'rider'
      ? `/pages/login/account?role=${role}`
      : `/pages/login/index?role=${role}`;
  uni.navigateTo({ url: loginUrl });
}
</script>

<style scoped>
.launch {
  min-height: 100vh;
  padding-left: 40rpx;
  padding-right: 40rpx;
  padding-bottom: 60rpx;
  background: linear-gradient(180deg, #fff4ea 0%, #f5f6f8 42%);
}

.launch-head {
  padding: 48rpx 8rpx 56rpx;
}

.launch-title {
  display: block;
  font-size: 64rpx;
  font-weight: 700;
  letter-spacing: 4rpx;
  color: #1f2329;
}

.launch-sub {
  display: block;
  margin-top: 16rpx;
  color: #8a9099;
  font-size: 28rpx;
  letter-spacing: 1rpx;
}

.role-list {
  display: flex;
  flex-direction: column;
  gap: 24rpx;
}

.role-card {
  display: flex;
  align-items: center;
  padding: 32rpx;
  background: #ffffff;
  border-radius: 24rpx;
  box-shadow: 0 10rpx 30rpx rgba(31, 35, 41, 0.06);
}

.role-mark {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 88rpx;
  height: 88rpx;
  border-radius: 22rpx;
  color: #ffffff;
  font-size: 36rpx;
  font-weight: 600;
}

.role-body {
  flex: 1;
  padding-left: 24rpx;
}

.role-name {
  display: block;
  font-size: 32rpx;
  font-weight: 600;
}

.role-desc {
  display: block;
  margin-top: 8rpx;
  color: #8a9099;
  font-size: 24rpx;
}

.role-arrow {
  color: #c0c4cc;
  font-size: 40rpx;
}

.launch-foot {
  margin-top: 60rpx;
  padding: 0 8rpx;
}

.foot-text {
  color: #9aa0a6;
  font-size: 24rpx;
  line-height: 38rpx;
}
</style>
