<template>
  <view class="page">
    <view class="hero-card">
      <text class="hero-title">你好，{{ authState.user?.nickname || '跑腿用户' }}</text>
      <text class="hero-desc">同城 10 公里内，文件、餐饮、商超小件送到手</text>
      <view class="hero-actions">
        <view class="hero-btn" @tap="goCreate">立即下单</view>
        <view class="hero-btn hero-btn-ghost" @tap="goList">我的订单</view>
      </view>
    </view>

    <view class="card">
      <view class="row" @tap="goCreate">
        <view>
          <text class="row-title">发起跑腿</text>
          <text class="row-sub">选择地址、物品类型，实时试算价格</text>
        </view>
        <text class="row-arrow">›</text>
      </view>
      <view class="row" @tap="goList">
        <view>
          <text class="row-title">我的订单</text>
          <text class="row-sub">查看待支付、待接单与历史订单</text>
        </view>
        <text class="row-arrow">›</text>
      </view>
      <view class="row" @tap="goAddress">
        <view>
          <text class="row-title">地址簿</text>
          <text class="row-sub">管理常用取件 / 收件地址</text>
        </view>
        <text class="row-arrow">›</text>
      </view>
      <view class="row" @tap="goMine">
        <view>
          <text class="row-title">我的</text>
          <text class="row-sub">账号信息与角色切换</text>
        </view>
        <text class="row-arrow">›</text>
      </view>
    </view>

    <view class="card">
      <text class="section-title">计价说明</text>
      <text class="muted">基础价 5 元含 3 公里，超出部分按公里计费；5kg 内免重量费，22:00-06:00 收取夜间服务费。</text>
    </view>

    <view class="btn-ghost" @tap="switchRole">切换角色</view>
  </view>
</template>

<script setup lang="ts">
import { onShow } from '@dcloudio/uni-app';
import { authState } from '@/store/auth';

onShow(() => {
  if (!authState.token || authState.user?.role !== 'user') {
    uni.reLaunch({ url: '/pages/index/index' });
  }
});

function go(url: string) {
  uni.navigateTo({ url });
}

function goCreate() {
  go('/packages/user/pages/order/create');
}

function goList() {
  go('/packages/user/pages/order/list');
}

function goAddress() {
  go('/packages/user/pages/address/list');
}

function goMine() {
  go('/packages/user/pages/mine/index');
}

function switchRole() {
  uni.reLaunch({ url: '/pages/index/index' });
}
</script>

<style scoped>
.hero-actions {
  display: flex;
  gap: 20rpx;
  margin-top: 32rpx;
}

.hero-btn {
  flex: 1;
  height: 76rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 38rpx;
  background: #ffffff;
  color: #ff6a00;
  font-size: 28rpx;
  font-weight: 600;
}

.hero-btn-ghost {
  background: rgba(255, 255, 255, 0.18);
  color: #ffffff;
  border: 1rpx solid rgba(255, 255, 255, 0.6);
}
</style>
