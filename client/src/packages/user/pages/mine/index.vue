<template>
  <view class="page">
    <view class="hero-card">
      <text class="hero-title">{{ authState.user?.nickname || '微信用户' }}</text>
      <text class="hero-desc">身份：跑腿用户 · 平台：{{ platformLabel }}</text>
    </view>

    <view class="card">
      <view class="row">
        <text class="row-title">手机号</text>
        <text class="row-value">{{ authState.user?.phone || '未绑定' }}</text>
      </view>
      <view class="row" @tap="goAddress">
        <text class="row-title">地址簿</text>
        <text class="row-arrow">›</text>
      </view>
      <view class="row" @tap="goCoupons">
        <text class="row-title">我的补偿券</text>
        <text class="row-arrow">›</text>
      </view>
    </view>

    <view class="btn-ghost" @tap="switchRole">切换角色</view>
    <view class="btn-ghost" @tap="switchAccount">切换账号</view>
    <view class="btn-ghost" @tap="logout">退出登录</view>
    <view class="btn-ghost danger" @tap="closeAccount">注销账号</view>
  </view>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { onShow } from '@dcloudio/uni-app';
import { deleteMyAccount } from '@/api/auth';
import { authState, clearSession } from '@/store/auth';
import { toastError } from '@/utils/feedback';

const platformLabel = computed(() => {
  const map: Record<string, string> = { weixin: '微信', alipay: '支付宝', toutiao: '抖音' };
  return map[authState.user?.platform || ''] || authState.user?.platform || '-';
});

onShow(() => {
  if (!authState.token || authState.user?.role !== 'user') {
    uni.reLaunch({ url: '/pages/index/index' });
  }
});

function goAddress() {
  uni.navigateTo({ url: '/packages/user/pages/address/list' });
}

function goCoupons() {
  uni.navigateTo({ url: '/packages/user/pages/coupons/index' });
}

function switchRole() {
  uni.reLaunch({ url: '/pages/index/index' });
}

function switchAccount() {
  clearSession();
  uni.reLaunch({ url: '/pages/login/account?role=user' });
}

function logout() {
  uni.showModal({
    title: '退出登录',
    content: '退出后需要重新输入手机号和密码登录，确定退出吗？',
    confirmColor: '#ff6a00',
    success: (res) => {
      if (!res.confirm) return;
      clearSession();
      uni.reLaunch({ url: '/pages/index/index' });
    },
  });
}

function closeAccount() {
  uni.showModal({
    title: '注销账号',
    content: '注销后该账号将无法登录，历史订单记录会保留。确定注销吗？',
    confirmColor: '#e5484d',
    success: async (res) => {
      if (!res.confirm) return;
      try {
        await deleteMyAccount();
        clearSession();
        uni.reLaunch({ url: '/pages/index/index' });
      } catch (err) {
        toastError(err);
      }
    },
  });
}
</script>

<style scoped>
.row-value {
  color: #8a9099;
  font-size: 26rpx;
}

.danger {
  color: #e5484d;
}
</style>
