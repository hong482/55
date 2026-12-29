<template>
  <view class="page">
    <view class="hero-card">
      <text class="hero-title">骑士工作台</text>
      <text class="hero-desc">{{ heroDesc }}</text>
      <view class="hero-actions">
        <view class="hero-btn" @tap="goPool">附近订单</view>
        <view class="hero-btn hero-btn-ghost" @tap="goOrders">
          进行中 {{ profile?.activeOrders || 0 }}
        </view>
      </view>
    </view>

    <view class="card">
      <view class="row">
        <view class="row-main">
          <text class="row-title">接单开关</text>
          <text class="row-sub">{{ profile?.acceptEnabled ? '已开启，可接附近订单' : '关闭中，不会收到新订单' }}</text>
        </view>
        <switch
          :checked="Boolean(profile?.acceptEnabled)"
          color="#ff6a00"
          @change="onSwitchChange"
        />
      </view>

      <view class="row" @tap="goCert">
        <view class="row-main">
          <text class="row-title">实名认证</text>
          <text class="row-sub" :class="{ 'text-danger': profile?.certStatus === 'rejected' }">
            {{ certText }}
          </text>
        </view>
        <text class="row-arrow">›</text>
      </view>

      <view v-if="reasons.length > 0" class="reason-box">
        <text class="reason-title">当前不可接单</text>
        <text v-for="(item, index) in reasons" :key="index" class="reason-item">· {{ item }}</text>
      </view>
    </view>

    <view class="card">
      <view class="row" @tap="goPool">
        <view class="row-main">
          <text class="row-title">附近订单池</text>
          <text class="row-sub">默认 3 公里内，先到先得</text>
        </view>
        <text class="row-arrow">›</text>
      </view>
      <view class="row" @tap="goOrders">
        <view class="row-main">
          <text class="row-title">进行中订单</text>
          <text class="row-sub">已接单与配送中订单</text>
        </view>
        <text class="row-arrow">›</text>
      </view>
      <view class="row" @tap="goIncome">
        <view class="row-main">
          <text class="row-title">我的收益</text>
          <text class="row-sub">今日 ¥{{ formatYuan(todayCents) }}</text>
        </view>
        <text class="row-arrow">›</text>
      </view>
    </view>

    <view class="metrics">
      <view class="metric">
        <text class="metric-value">{{ profile?.completedOrders || 0 }}</text>
        <text class="metric-label">累计完成</text>
      </view>
      <view class="metric">
        <text class="metric-value">{{ ratingText }}</text>
        <text class="metric-label">服务评分</text>
      </view>
      <view class="metric">
        <text class="metric-value">{{ profile?.ratingCount || 0 }}</text>
        <text class="metric-label">评价数</text>
      </view>
    </view>

    <view class="card">
      <view class="row">
        <view class="row-main">
          <text class="row-title">当前定位</text>
          <text class="row-sub">{{ locationText }}</text>
        </view>
        <view class="locate-actions">
          <text class="locate-btn ghost" @tap="chooseViewLocation">选择位置</text>
          <text class="locate-btn" @tap="syncLocation(false)">{{ locating ? '定位中…' : '重新定位' }}</text>
        </view>
      </view>
    </view>

    <view class="card">
      <view class="row">
        <view class="row-main">
          <text class="row-title">当前账号</text>
          <text class="row-sub">{{ authState.user?.phone || '未绑定手机号' }}</text>
        </view>
      </view>
    </view>

    <view class="btn-ghost" @tap="switchRole">切换角色</view>
    <view class="btn-ghost" @tap="switchAccount">切换账号</view>
    <view class="btn-ghost" @tap="logout">退出登录</view>
    <view class="btn-ghost danger" @tap="closeAccount">注销账号</view>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { onShow } from '@dcloudio/uni-app';
import { getRiderProfile, listRiderIncomes, reportLocation, RiderProfile, setAcceptSwitch } from '@/api/rider';
import { deleteMyAccount } from '@/api/auth';
import { adapter } from '@/adapters';
import { authState, clearSession } from '@/store/auth';
import { toastError, toastSuccess } from '@/utils/feedback';
import { formatYuan } from '@/utils/order';
import {
  formatRiderViewLocation,
  getRiderViewLocation,
  RiderViewLocation,
  saveRiderViewLocation,
} from '@/utils/riderLocation';

const profile = ref<RiderProfile | null>(null);
const todayCents = ref(0);
const locating = ref(false);
const locationFailed = ref(false);
/** 手动选择的查看位置；为空时使用实时定位 */
const viewLocation = ref<RiderViewLocation | null>(null);

const locationText = computed(() => {
  if (locating.value) return '正在获取定位…';
  if (locationFailed.value) return '定位失败，请检查位置权限后重新定位';
  if (viewLocation.value) return `已选查看位置 ${formatRiderViewLocation(viewLocation.value)}`;
  const locatedAt = profile.value?.lastLocatedAt;
  if (!locatedAt) return '尚未上报位置，无法看到附近订单';
  const time = String(locatedAt).slice(11, 16);
  return `已定位 ${profile.value?.lastLng?.toFixed(4) ?? ''}, ${profile.value?.lastLat?.toFixed(4) ?? ''}${time ? ` · ${time}` : ''}`;
});

/** 上报骑士当前位置，订单池按该位置与取件点距离匹配订单 */
async function syncLocation(silent = true) {
  if (locating.value) return;
  locating.value = true;
  try {
    const location = await adapter.getLocation();
    saveRiderViewLocation(null);
    viewLocation.value = null;
    await reportLocation(location.lng, location.lat);
    locationFailed.value = false;
    if (!silent) toastSuccess('定位已更新');
    await load();
  } catch (err) {
    locationFailed.value = true;
    if (!silent) toastError(err);
    await load();
  } finally {
    locating.value = false;
  }
}

/** 手动选择查看位置，订单池按该位置匹配附近订单 */
async function chooseViewLocation() {
  try {
    const picked = await adapter.chooseLocation();
    const value: RiderViewLocation = {
      lng: picked.lng,
      lat: picked.lat,
      name: picked.name,
      address: picked.address,
    };
    saveRiderViewLocation(value);
    viewLocation.value = value;
    locationFailed.value = false;
    await reportLocation(value.lng, value.lat);
    toastSuccess('已切换查看位置');
    await load();
  } catch (err) {
    toastError(err);
  }
}

/** 使用手动选择的查看位置刷新订单与资料 */
async function syncViewLocation() {
  const manual = viewLocation.value;
  if (!manual) return;
  try {
    await reportLocation(manual.lng, manual.lat);
    locationFailed.value = false;
  } catch (err) {
    locationFailed.value = true;
    toastError(err);
  }
  await load();
}

const reasons = computed(() => profile.value?.qualification.reasons || []);
const ratingText = computed(() => {
  const value = profile.value?.rating ?? 5;
  return value.toFixed(1);
});
const heroDesc = computed(() => {
  if (!profile.value) return '正在加载骑士资料…';
  if (profile.value.certStatus === 'approved') {
    return profile.value.acceptEnabled ? '接单中，附近订单等你来抢' : '认证已通过，打开接单开关开始接单';
  }
  if (profile.value.certStatus === 'pending') return '实名认证审核中，通过后即可接单';
  if (profile.value.certStatus === 'rejected') return '认证被驳回，请修改资料后重新提交';
  return '完成实名认证后即可开启接单';
});
const certText = computed(() => {
  const value = profile.value;
  if (!value || value.certStatus === 'none') return '未提交，点击开始认证';
  if (value.certStatus === 'pending') return '审核中，请耐心等待';
  if (value.certStatus === 'rejected') {
    return value.latestCertification?.rejectReason
      ? `已驳回：${value.latestCertification.rejectReason}`
      : '已驳回，请修改后重新提交';
  }
  return `已通过 · ${value.realName || ''}`;
});

onShow(() => {
  if (!authState.token || authState.user?.role !== 'user') {
    uni.reLaunch({ url: '/pages/index/index' });
    return;
  }
  const manual = getRiderViewLocation();
  viewLocation.value = manual;
  if (manual) {
    void syncViewLocation();
  } else {
    void syncLocation();
  }
});

async function load() {
  try {
    const [profileRes, incomeRes] = await Promise.all([
      getRiderProfile(),
      listRiderIncomes({ page: 1, pageSize: 1 }),
    ]);
    profile.value = profileRes;
    todayCents.value = incomeRes.summary.todayCents;
  } catch (err) {
    toastError(err);
  }
}

async function onSwitchChange(e: Event) {
  const detail = (e as unknown as { detail?: { value: boolean } }).detail;
  const enabled = Boolean(detail?.value);

  try {
    await setAcceptSwitch(enabled);
    toastSuccess(enabled ? '已开启接单' : '已关闭接单');
  } catch (err) {
    toastError(err);
  }
  await load();
}

function goPool() {
  uni.navigateTo({ url: '/packages/rider/pages/pool/index' });
}

function goOrders() {
  uni.navigateTo({ url: '/packages/rider/pages/orders/index' });
}

function goIncome() {
  uni.navigateTo({ url: '/packages/rider/pages/income/index' });
}

function goCert() {
  uni.navigateTo({ url: '/packages/rider/pages/cert/index' });
}

function switchRole() {
  uni.reLaunch({ url: '/pages/index/index' });
}

function switchAccount() {
  clearSession();
  uni.reLaunch({ url: '/pages/login/account?role=rider' });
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
    content: '注销后该账号将无法登录，历史订单与收益记录会保留。确定注销吗？',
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
.hero-actions {
  display: flex;
  gap: 20rpx;
  margin-top: 32rpx;
}

.hero-btn {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  height: 76rpx;
  border-radius: 38rpx;
  background: #ffffff;
  color: #ff6a00;
  font-size: 28rpx;
  font-weight: 500;
}

.hero-btn-ghost {
  background: rgba(255, 255, 255, 0.18);
  color: #ffffff;
  border: 1rpx solid rgba(255, 255, 255, 0.6);
}

.row-main {
  flex: 1;
  padding-right: 20rpx;
}

.locate-actions {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: 12rpx;
}

.locate-btn {
  flex-shrink: 0;
  align-self: center;
  padding: 10rpx 22rpx;
  border-radius: 999rpx;
  background: #fff1e6;
  color: #ff6a00;
  font-size: 24rpx;
}

.locate-btn.ghost {
  background: #f2f3f5;
  color: #4e5661;
}

.danger {
  color: #e5484d;
}

.text-danger {
  color: #e5484d;
}

.reason-box {
  margin-top: 20rpx;
  padding: 20rpx 24rpx;
  border-radius: 16rpx;
  background: #fff5f5;
}

.reason-title {
  display: block;
  margin-bottom: 8rpx;
  color: #e5484d;
  font-size: 26rpx;
  font-weight: 500;
}

.reason-item {
  display: block;
  color: #b4434a;
  font-size: 24rpx;
  line-height: 38rpx;
}

.metrics {
  display: flex;
  margin-top: 28rpx;
  padding: 28rpx 0;
  border-radius: 20rpx;
  background: #ffffff;
  box-shadow: 0 6rpx 24rpx rgba(31, 35, 41, 0.04);
}

.metric {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
}

.metric + .metric {
  border-left: 1rpx solid #f0f1f3;
}

.metric-value {
  color: #1f2329;
  font-size: 38rpx;
  font-weight: 600;
}

.metric-label {
  margin-top: 8rpx;
  color: #8a9099;
  font-size: 24rpx;
}
</style>
