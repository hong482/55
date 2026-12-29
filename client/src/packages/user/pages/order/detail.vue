<template>
  <view class="page detail-page">
    <view v-if="loading" class="empty">加载中…</view>

    <template v-else-if="order">
      <view class="status-card" :class="statusClass">
        <text class="status-title">{{ statusText }}</text>
        <text v-if="order.status === 'PENDING_PAYMENT'" class="status-sub">
          剩余支付时间 {{ countdownText }}
        </text>
        <text v-else-if="order.status === 'PENDING_ACCEPT'" class="status-sub">
          已支付，正在等待骑士接单
        </text>
        <text v-else-if="order.status === 'ACCEPTED'" class="status-sub">
          骑士已接单，正在前往取件
        </text>
        <text v-else-if="order.status === 'PICKED_UP'" class="status-sub">
          骑士已取件，配送中
        </text>
        <text v-else-if="order.status === 'DELIVERED'" class="status-sub">
          骑士已送达，请确认收货
        </text>
        <text v-else-if="order.status === 'COMPLETED'" class="status-sub">
          订单已完成，感谢使用
        </text>
        <text v-else-if="order.status === 'REFUNDING'" class="status-sub">
          退款处理中，请稍候
        </text>
        <text v-else-if="order.status === 'REFUNDED'" class="status-sub">
          退款已完成，款项将原路退回
        </text>
        <text v-else-if="order.status === 'REFUND_FAILED'" class="status-sub">
          退款失败，请联系客服处理
        </text>
        <text v-else-if="order.status === 'ARBITRATING'" class="status-sub">
          客服正在处理申诉，请耐心等待
        </text>
        <text v-else class="status-sub">{{ order.cancelReason || '订单已关闭' }}</text>
      </view>

      <view class="card">
        <view class="row">
          <text class="row-title">订单号</text>
          <text class="row-value">{{ order.orderNo }}</text>
        </view>
        <view class="row">
          <text class="row-title">下单时间</text>
          <text class="row-value">{{ formatDateTime(order.createdAt) }}</text>
        </view>
      </view>

      <view class="card">
        <view class="route-item">
          <view class="dot pickup" />
          <view class="route-body">
            <text class="route-label">取件</text>
            <text class="route-name">{{ order.pickup.name }} {{ order.pickup.phone }}</text>
            <text class="route-address">{{ order.pickup.address }}</text>
          </view>
        </view>
        <view class="route-item">
          <view class="dot delivery" />
          <view class="route-body">
            <text class="route-label">收件</text>
            <text class="route-name">{{ order.delivery.name }} {{ order.delivery.phone }}</text>
            <text class="route-address">{{ order.delivery.address }}</text>
          </view>
        </view>
        <text class="route-distance">计费距离 {{ distanceKmLabel(order.distanceM) }}</text>
      </view>

      <view v-if="order.rider" class="card">
        <text class="section-title">配送骑士</text>
        <view class="rider-head">
          <view class="rider-avatar">{{ order.rider.name.slice(0, 1) }}</view>
          <view class="rider-info">
            <text class="rider-name">{{ order.rider.name }}</text>
            <text class="rider-meta">
              评分 {{ order.rider.rating.toFixed(1) }} · 已完成 {{ order.rider.completedOrders }} 单
            </text>
          </view>
          <view class="call-btn" @tap="callRider">拨打 {{ order.rider.phoneMasked }}</view>
        </view>
        <text v-if="order.latestTrack" class="rider-track">
          骑士位置更新于 {{ formatDateTime(order.latestTrack.reportedAt) }}
        </text>
      </view>

      <view class="card">
        <view class="row">
          <text class="row-title">物品类型</text>
          <text class="row-value">{{ ITEM_TYPE_TEXT[order.itemType] || order.itemType }}</text>
        </view>
        <view class="row">
          <text class="row-title">物品重量</text>
          <text class="row-value">{{ order.weightKg }} kg</text>
        </view>
        <view class="row">
          <text class="row-title">期望取件</text>
          <text class="row-value">{{ formatDateTime(order.expectedPickupAt) }}</text>
        </view>
        <view v-if="order.remark" class="row">
          <text class="row-title">备注</text>
          <text class="row-value remark">{{ order.remark }}</text>
        </view>
      </view>

      <view class="card">
        <text class="section-title">费用明细</text>
        <view class="fee-row">
          <text>基础价（含 3 公里）</text>
          <text>¥{{ formatYuan(order.pricing.basePriceCents) }}</text>
        </view>
        <view v-if="order.pricing.mileageCents > 0" class="fee-row">
          <text>超里程 {{ extraKm }} 公里</text>
          <text>+¥{{ formatYuan(order.pricing.mileageCents) }}</text>
        </view>
        <view v-if="order.pricing.weightCents > 0" class="fee-row">
          <text>重量附加</text>
          <text>+¥{{ formatYuan(order.pricing.weightCents) }}</text>
        </view>
        <view v-if="order.pricing.nightApplied" class="fee-row">
          <text>夜间服务费</text>
          <text>+¥{{ formatYuan(order.pricing.nightCents) }}</text>
        </view>
        <view v-if="order.discountCents > 0" class="fee-row coupon-fee">
          <text>补偿券优惠</text>
          <text>-¥{{ formatYuan(order.discountCents) }}</text>
        </view>
        <view class="fee-row fee-total">
          <text>{{ order.discountCents > 0 ? '实付' : '合计' }}</text>
          <text>¥{{ formatYuan(order.totalCents) }}</text>
        </view>
      </view>

      <view v-if="order.coupon" class="card">
        <view class="section-head">
          <text class="section-title">补偿券</text>
          <text class="tag">{{ COUPON_STATUS_TEXT[order.coupon.status] || order.coupon.status }}</text>
        </view>
        <view class="row">
          <text class="row-title">券号</text>
          <text class="row-value">{{ order.coupon.couponNo }}</text>
        </view>
        <view class="row">
          <text class="row-title">面额</text>
          <text class="row-value">¥{{ formatYuan(order.coupon.amountCents) }}</text>
        </view>
        <view class="row">
          <text class="row-title">有效期至</text>
          <text class="row-value">{{ formatDateTime(order.coupon.expireAt) }}</text>
        </view>
        <text v-if="order.coupon.status === 'unused'" class="muted">订单已取消或退款，券已返还账户</text>
      </view>

      <view v-if="order.deliveryPhoto || order.deliveryNote" class="card">
        <text class="section-title">送达凭证</text>
        <image
          v-if="order.deliveryPhoto"
          class="proof-image"
          :src="fileUrl(order.deliveryPhoto)"
          mode="widthFix"
        />
        <text v-if="order.deliveryNote" class="muted">说明：{{ order.deliveryNote }}</text>
      </view>

      <view v-if="order.refund" class="card refund-card">
        <text class="section-title">退款信息</text>
        <view class="row">
          <text class="row-title">退款金额</text>
          <text class="row-value refund-amount">¥{{ formatYuan(order.refund.amountCents) }}</text>
        </view>
        <view class="row">
          <text class="row-title">退款状态</text>
          <text class="row-value">{{ REFUND_STATUS_TEXT[order.refund.status] || order.refund.status }}</text>
        </view>
        <view class="row">
          <text class="row-title">退款流水</text>
          <text class="row-value">{{ order.refund.refundNo }}</text>
        </view>
        <view class="row">
          <text class="row-title">完成时间</text>
          <text class="row-value">{{ formatDateTime(order.refund.refundedAt) }}</text>
        </view>
        <text class="muted">原因：{{ order.refund.reason }}</text>
      </view>

      <view v-if="order.appeal" class="card">
        <view class="section-head">
          <text class="section-title">申诉进度</text>
          <text class="tag">{{ APPEAL_STATUS_TEXT[order.appeal.status] || order.appeal.status }}</text>
        </view>
        <text class="muted">工单号 {{ order.appeal.ticketNo }}</text>
        <text class="appeal-desc">{{ order.appeal.description }}</text>
        <view v-if="order.appeal.images.length > 0" class="proof-list">
          <image
            v-for="(img, index) in order.appeal.images"
            :key="index"
            class="proof-thumb"
            :src="fileUrl(img)"
            mode="aspectFill"
          />
        </view>
        <text v-if="order.appeal.result" class="appeal-result">
          裁定结果：{{
            order.appeal.result === 'refund'
              ? '全额退款'
              : order.appeal.result === 'compensation'
                ? '发放补偿券'
                : '驳回'
          }}
          {{ order.appeal.resultRemark ? `· ${order.appeal.resultRemark}` : '' }}
        </text>
        <text class="muted">提交时间 {{ formatDateTime(order.appeal.createdAt) }}</text>
      </view>

      <view v-if="order.review" class="card">
        <view class="section-head">
          <text class="section-title">我的评价</text>
          <text class="stars">{{ starText(order.review.rating) }}</text>
        </view>
        <view v-if="order.review.tags.length > 0" class="tag-list">
          <text v-for="tag in order.review.tags" :key="tag" class="tag">
            {{ REVIEW_TAG_TEXT[tag] || tag }}
          </text>
        </view>
        <text v-if="order.review.content" class="review-content">{{ order.review.content }}</text>
        <text class="muted">{{ formatDateTime(order.review.createdAt) }}</text>
      </view>

      <view class="card">
        <text class="section-title">订单进度</text>
        <view class="timeline">
          <view v-for="(log, index) in order.statusLogs" :key="index" class="timeline-item">
            <view class="timeline-dot" />
            <view class="timeline-body">
              <text class="timeline-title">{{ logTitle(log) }}</text>
              <text class="timeline-sub">
                {{ formatDateTime(log.createdAt) }} · {{ OPERATOR_TEXT[log.operatorType] || log.operatorType }}
              </text>
              <text v-if="log.remark" class="timeline-remark">{{ log.remark }}</text>
            </view>
          </view>
        </view>
      </view>
    </template>

    <view v-else class="empty">
      <text>订单不存在或无权查看</text>
    </view>

    <view v-if="order && bottomVisible" class="bottom-bar">
      <view v-if="canCancelOnline" class="btn-ghost cancel-btn" @tap="requestCancel">
        {{ cancelBtnText }}
      </view>
      <view
        v-if="order.status === 'PENDING_PAYMENT'"
        class="btn-primary pay-btn"
        :class="{ disabled: paying }"
        @tap="pay"
      >
        {{ paying ? '支付中…' : '立即支付' }}
      </view>
      <view
        v-else-if="order.status === 'DELIVERED'"
        class="btn-primary pay-btn"
        :class="{ disabled: confirming }"
        @tap="onConfirmReceipt"
      >
        {{ confirming ? '提交中…' : '确认收货' }}
      </view>
      <view v-else-if="order.canReview" class="btn-primary pay-btn" @tap="goReview">评价骑士</view>
      <view v-if="order.canAppeal" class="btn-ghost appeal-btn" @tap="goAppeal">发起申诉</view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { onHide, onLoad, onShow, onUnload } from '@dcloudio/uni-app';
import { cancelOrder as requestCancelOrder, confirmReceipt, getOrderDetail, OrderDetail } from '@/api/order';
import { confirmMockPayment, createPayment } from '@/api/payment';
import { fileUrl } from '@/api/upload';
import { authState } from '@/store/auth';
import { toastError, toastSuccess } from '@/utils/feedback';
import {
  APPEAL_STATUS_TEXT,
  distanceKmLabel,
  formatDateTime,
  formatYuan,
  ITEM_TYPE_TEXT,
  ORDER_STATUS_TEXT,
  REFUND_STATUS_TEXT,
  REVIEW_TAG_TEXT,
} from '@/utils/order';
import { askMockPay, getPaymentKey } from '@/utils/pay';

const OPERATOR_TEXT: Record<string, string> = {
  user: '用户',
  rider: '骑士',
  cs: '客服',
  admin: '管理员',
  system: '系统',
};

const COUPON_STATUS_TEXT: Record<string, string> = {
  unused: '已返还',
  used: '已使用',
  expired: '已过期',
};

const orderId = ref(0);
const order = ref<OrderDetail | null>(null);
const loading = ref(true);
const paying = ref(false);
const confirming = ref(false);
const now = ref(Date.now());

let clockTimer: ReturnType<typeof setInterval> | null = null;
let pollTimer: ReturnType<typeof setInterval> | null = null;

const statusText = computed(() =>
  order.value ? ORDER_STATUS_TEXT[order.value.status] || order.value.status : '',
);

const statusClass = computed(() => {
  if (!order.value) return '';
  return `status-${order.value.status.toLowerCase().replace(/_/g, '-')}`;
});

const countdownText = computed(() => {
  if (!order.value) return '00:00';
  const deadline = new Date(order.value.payDeadline).getTime();
  const remain = Math.max(0, Math.floor((deadline - now.value) / 1000));
  const minutes = Math.floor(remain / 60);
  const seconds = remain % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
});

const extraKm = computed(() => Math.max(0, (order.value?.pricing.billableKm || 1) - 3));

const canCancelOnline = computed(() =>
  ['PENDING_PAYMENT', 'PENDING_ACCEPT', 'ACCEPTED'].includes(order.value?.status || ''),
);

const cancelBtnText = computed(() =>
  order.value?.status === 'PENDING_PAYMENT' ? '取消订单' : '取消并退款',
);

const bottomVisible = computed(() => {
  if (!order.value) return false;
  return (
    canCancelOnline.value ||
    order.value.status === 'DELIVERED' ||
    order.value.canReview ||
    order.value.canAppeal
  );
});

function starText(rating: number): string {
  return '★★★★★'.slice(0, rating) + '☆☆☆☆☆'.slice(0, 5 - rating);
}

onLoad((options) => {
  orderId.value = Number(options?.id || 0);
});

onShow(() => {
  if (!authState.token || authState.user?.role !== 'user') {
    uni.reLaunch({ url: '/pages/index/index' });
    return;
  }
  if (!orderId.value) {
    loading.value = false;
    return;
  }
  void load();
  startTimers();
});

onHide(() => {
  stopTimers();
});

onUnload(() => {
  stopTimers();
});

function startTimers() {
  stopTimers();
  now.value = Date.now();
  clockTimer = setInterval(() => {
    now.value = Date.now();
  }, 1000);
  pollTimer = setInterval(() => {
    const status = order.value?.status;
    if (
      status &&
      ['PENDING_PAYMENT', 'PENDING_ACCEPT', 'ACCEPTED', 'PICKED_UP', 'DELIVERED'].includes(status)
    ) {
      void load(true);
    }
  }, 3000);
}

function stopTimers() {
  if (clockTimer) clearInterval(clockTimer);
  if (pollTimer) clearInterval(pollTimer);
  clockTimer = null;
  pollTimer = null;
}

async function load(quiet = false) {
  if (!quiet) loading.value = true;
  try {
    order.value = await getOrderDetail(orderId.value);
  } catch (err) {
    if (!quiet) {
      order.value = null;
      toastError(err);
    }
  } finally {
    if (!quiet) loading.value = false;
  }
}

function logTitle(log: OrderDetail['statusLogs'][number]) {
  if (log.fromStatus === 'NONE') return '创建订单';
  return `订单变为${ORDER_STATUS_TEXT[log.toStatus] || log.toStatus}`;
}

async function pay() {
  if (!order.value || paying.value) return;
  paying.value = true;
  try {
    const payment = await createPayment(order.value.id, getPaymentKey(order.value.id));
    const paid = await askMockPay(order.value.totalCents);
    if (paid) {
      await confirmMockPayment(payment.paymentNo);
      toastSuccess('支付成功');
    }
    await load(true);
  } catch (err) {
    toastError(err);
    await load(true);
  } finally {
    paying.value = false;
  }
}

function requestCancel() {
  if (!order.value) return;
  const refundable = ['PENDING_ACCEPT', 'ACCEPTED'].includes(order.value.status);
  const couponTip =
    order.value.coupon?.status === 'used' ? '，补偿券将返还账户' : '';
  uni.showModal({
    title: refundable ? '取消并退款' : '取消订单',
    content: refundable
      ? `取消后将全额退款 ¥${formatYuan(order.value.totalCents)}${couponTip}，确定取消吗？`
      : '取消后订单将关闭，确定取消吗？',
    confirmColor: '#e5484d',
    success: async (res) => {
      if (!res.confirm || !order.value) return;
      try {
        await requestCancelOrder(order.value.id);
        toastSuccess(refundable ? '已取消，退款成功' : '订单已取消');
        await load(true);
      } catch (err) {
        toastError(err);
        await load(true);
      }
    },
  });
}

function goReview() {
  if (!order.value) return;
  uni.navigateTo({ url: `/packages/user/pages/review/create?orderId=${order.value.id}` });
}

function goAppeal() {
  if (!order.value) return;
  uni.navigateTo({ url: `/packages/user/pages/appeal/create?orderId=${order.value.id}` });
}

function callRider() {
  const phone = order.value?.rider?.phone;
  if (!phone) return;
  uni.makePhoneCall({ phoneNumber: phone, fail: () => undefined });
}

function onConfirmReceipt() {
  if (!order.value || confirming.value) return;
  uni.showModal({
    title: '确认收货',
    content: '请确认已收到物品，确认后订单完成，费用结算给骑士。',
    success: async (res) => {
      if (!res.confirm || !order.value) return;
      confirming.value = true;
      try {
        await confirmReceipt(order.value.id);
        toastSuccess('已确认收货');
        await load(true);
      } catch (err) {
        toastError(err);
        await load(true);
      } finally {
        confirming.value = false;
      }
    },
  });
}
</script>

<style scoped>
.detail-page {
  padding-bottom: 200rpx;
}

.status-card {
  padding: 40rpx 36rpx;
  border-radius: 24rpx;
  color: #ffffff;
  background: linear-gradient(135deg, #ff8a3d 0%, #ff6a00 100%);
  box-shadow: 0 16rpx 40rpx rgba(255, 106, 0, 0.22);
}

.status-card.status-pending-accept {
  background: linear-gradient(135deg, #4aa3ff 0%, #1f7ae0 100%);
  box-shadow: 0 16rpx 40rpx rgba(31, 122, 224, 0.2);
}

.status-card.status-cancelled {
  background: linear-gradient(135deg, #a8afb8 0%, #868d97 100%);
  box-shadow: 0 16rpx 40rpx rgba(134, 141, 151, 0.2);
}

.status-card.status-accepted,
.status-card.status-picked-up {
  background: linear-gradient(135deg, #4aa3ff 0%, #1f7ae0 100%);
  box-shadow: 0 16rpx 40rpx rgba(31, 122, 224, 0.2);
}

.status-card.status-delivered {
  background: linear-gradient(135deg, #7f8cff 0%, #5661e8 100%);
  box-shadow: 0 16rpx 40rpx rgba(86, 97, 232, 0.2);
}

.status-card.status-completed {
  background: linear-gradient(135deg, #4fbf7b 0%, #2f9e5f 100%);
  box-shadow: 0 16rpx 40rpx rgba(47, 158, 95, 0.2);
}

.status-card.status-refunded {
  background: linear-gradient(135deg, #8f9aa8 0%, #6b7684 100%);
  box-shadow: 0 16rpx 40rpx rgba(107, 118, 132, 0.2);
}

.status-card.status-refunding,
.status-card.status-arbitrating {
  background: linear-gradient(135deg, #ff9f43 0%, #e07b0a 100%);
  box-shadow: 0 16rpx 40rpx rgba(224, 123, 10, 0.2);
}

.status-card.status-refund-failed {
  background: linear-gradient(135deg, #f06a6a 0%, #cf3f3f 100%);
  box-shadow: 0 16rpx 40rpx rgba(207, 63, 63, 0.2);
}

.status-title {
  display: block;
  font-size: 42rpx;
  font-weight: 600;
  letter-spacing: 2rpx;
}

.status-sub {
  display: block;
  margin-top: 12rpx;
  font-size: 26rpx;
  opacity: 0.92;
}

.row-value {
  color: #8a9099;
  font-size: 26rpx;
}

.row-value.remark {
  max-width: 420rpx;
  text-align: right;
}

.route-item {
  display: flex;
  gap: 20rpx;
}

.route-item + .route-item {
  margin-top: 28rpx;
}

.dot {
  width: 18rpx;
  height: 18rpx;
  margin-top: 10rpx;
  border-radius: 50%;
}

.dot.pickup {
  background: #ff6a00;
}

.dot.delivery {
  background: #1f7ae0;
}

.route-body {
  flex: 1;
}

.route-label {
  color: #8a9099;
  font-size: 24rpx;
}

.route-name {
  display: block;
  margin-top: 6rpx;
  font-size: 28rpx;
  font-weight: 500;
}

.route-address {
  display: block;
  margin-top: 6rpx;
  color: #4e5661;
  font-size: 26rpx;
  line-height: 40rpx;
}

.route-distance {
  display: block;
  margin-top: 24rpx;
  padding-top: 20rpx;
  border-top: 1rpx solid #f0f1f3;
  color: #8a9099;
  font-size: 24rpx;
}

.rider-head {
  display: flex;
  align-items: center;
  margin-top: 20rpx;
}

.rider-avatar {
  width: 76rpx;
  height: 76rpx;
  margin-right: 20rpx;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #fff1e6;
  color: #ff6a00;
  font-size: 32rpx;
  font-weight: 600;
}

.rider-info {
  flex: 1;
}

.rider-name {
  display: block;
  color: #1f2329;
  font-size: 28rpx;
  font-weight: 500;
}

.rider-meta {
  display: block;
  margin-top: 6rpx;
  color: #8a9099;
  font-size: 24rpx;
}

.call-btn {
  padding: 10rpx 24rpx;
  border-radius: 30rpx;
  border: 1rpx solid #ffd2b3;
  color: #ff6a00;
  font-size: 24rpx;
}

.rider-track {
  display: block;
  margin-top: 16rpx;
  color: #8a9099;
  font-size: 22rpx;
}

.proof-image {
  width: 100%;
  margin-top: 16rpx;
  border-radius: 16rpx;
}

.fee-row {
  display: flex;
  justify-content: space-between;
  padding: 16rpx 0;
  color: #4e5661;
  font-size: 26rpx;
}

.fee-total {
  margin-top: 8rpx;
  padding-top: 24rpx;
  border-top: 1rpx solid #f0f1f3;
  color: #1f2329;
  font-size: 30rpx;
  font-weight: 600;
}

.coupon-fee {
  color: #e07b0a;
}

.timeline {
  margin-top: 8rpx;
}

.timeline-item {
  position: relative;
  display: flex;
  gap: 20rpx;
  padding: 20rpx 0;
}

.timeline-dot {
  width: 14rpx;
  height: 14rpx;
  margin-top: 12rpx;
  border-radius: 50%;
  background: #ff6a00;
}

.timeline-body {
  flex: 1;
}

.timeline-title {
  display: block;
  font-size: 28rpx;
  font-weight: 500;
}

.timeline-sub {
  display: block;
  margin-top: 8rpx;
  color: #8a9099;
  font-size: 24rpx;
}

.timeline-remark {
  display: block;
  margin-top: 6rpx;
  color: #4e5661;
  font-size: 24rpx;
}

.section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.section-head .section-title {
  margin-bottom: 0;
}

.refund-amount {
  color: #2f9e5f;
  font-weight: 600;
}

.stars {
  color: #ff9f1c;
  font-size: 28rpx;
  letter-spacing: 2rpx;
}

.tag-list {
  display: flex;
  flex-wrap: wrap;
  gap: 12rpx;
  margin-top: 16rpx;
}

.tag {
  padding: 6rpx 18rpx;
  border-radius: 24rpx;
  background: #f5f6f8;
  color: #4e5661;
  font-size: 22rpx;
}

.review-content {
  display: block;
  margin-top: 16rpx;
  color: #1f2329;
  font-size: 26rpx;
  line-height: 40rpx;
}

.appeal-desc {
  display: block;
  margin: 16rpx 0;
  color: #1f2329;
  font-size: 26rpx;
  line-height: 40rpx;
}

.proof-list {
  display: flex;
  gap: 16rpx;
  margin-bottom: 16rpx;
}

.proof-thumb {
  width: 160rpx;
  height: 160rpx;
  border-radius: 12rpx;
}

.appeal-result {
  display: block;
  margin-bottom: 12rpx;
  color: #e07b0a;
  font-size: 24rpx;
}

.appeal-btn {
  width: 240rpx;
  margin-top: 0;
}

.bottom-bar {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  display: flex;
  gap: 24rpx;
  padding: 20rpx 32rpx calc(20rpx + env(safe-area-inset-bottom));
  background: #ffffff;
  box-shadow: 0 -6rpx 24rpx rgba(31, 35, 41, 0.06);
}

.cancel-btn {
  width: 240rpx;
  margin-top: 0;
}

.pay-btn {
  flex: 1;
}
</style>
