<template>
  <view class="page detail-page">
    <view v-if="order" class="status-card">
      <text class="status-title">{{ ORDER_STATUS_TEXT[order.status] || order.status }}</text>
      <text class="status-no">{{ order.orderNo }}</text>
      <text class="status-time">下单 {{ formatDateTime(order.createdAt) }}</text>
    </view>

    <view v-if="order" class="card">
      <text class="section-title">用户与骑士</text>
      <view class="row">
        <text class="row-title">用户</text>
        <text class="row-value">
          {{ order.user?.nickname || '未设置昵称' }}
          <text v-if="order.user?.phone" class="link" @tap="call(order.user?.phone || '')">
            {{ order.user.phone }}
          </text>
        </text>
      </view>
      <view class="row">
        <text class="row-title">骑士</text>
        <text class="row-value">
          {{ order.rider ? `${order.rider.realName} · ${order.rider.rating} 分 · ${order.rider.completedOrders} 单` : '未接单' }}
          <text v-if="order.rider" class="link" @tap="call(order.rider?.phone || '')">拨打</text>
        </text>
      </view>
      <view v-if="order.rider" class="row">
        <text class="row-title">骑士状态</text>
        <text class="row-value">
          {{ order.rider.certStatus === 'approved' ? '已认证' : order.rider.certStatus }}
          · {{ order.rider.acceptEnabled ? '接单开启' : '接单关闭' }}
        </text>
      </view>
      <view v-if="order.rider" class="row">
        <text class="row-title">违规记录</text>
        <text class="row-value" :class="{ danger: order.rider.bannedUntil }">
          {{ order.rider.violationCount || 0 }} 次 · {{ order.rider.bannedUntil ? '封禁中' : '正常' }}
        </text>
      </view>
      <view v-if="order.rider?.bannedUntil" class="warn-box">
        <text class="warn-title">骑士封禁至 {{ formatDateTime(order.rider.bannedUntil) }}</text>
      </view>
      <view v-if="order.rider && order.rider.recentViolations?.length" class="violation-list">
        <text v-for="item in order.rider.recentViolations" :key="item.id" class="violation-item">
          {{ formatDateTime(item.createdAt) }} ·
          {{ VIOLATION_ACTION_TEXT[item.action] || item.action }}：{{ item.description }}
        </text>
      </view>
    </view>

    <view v-if="order && order.compensations.length > 0" class="card">
      <text class="section-title">用户补偿券</text>
      <view v-for="coupon in order.compensations" :key="coupon.id" class="coupon-row">
        <view class="coupon-main">
          <text class="coupon-amount">¥{{ formatYuan(coupon.amountCents) }}</text>
          <text class="coupon-meta">{{ coupon.couponNo }} · 有效期至 {{ formatDateTime(coupon.expireAt) }}</text>
          <text v-if="coupon.remark" class="coupon-meta">{{ coupon.remark }}</text>
        </view>
        <text class="coupon-status">{{ COUPON_STATUS_TEXT[coupon.status] || coupon.status }}</text>
      </view>
    </view>

    <view v-if="order" class="card">
      <text class="section-title">配送信息</text>
      <view class="addr-block">
        <text class="addr-tag pickup">取</text>
        <view class="addr-main">
          <text class="addr-text">{{ order.pickup.address }}</text>
          <text class="addr-sub">{{ order.pickup.name }} · {{ order.pickup.phone }}</text>
        </view>
      </view>
      <view class="addr-block">
        <text class="addr-tag delivery">送</text>
        <view class="addr-main">
          <text class="addr-text">{{ order.delivery.address }}</text>
          <text class="addr-sub">{{ order.delivery.name }} · {{ order.delivery.phone }}</text>
        </view>
      </view>
      <view class="row">
        <text class="row-title">物品</text>
        <text class="row-value">{{ ITEM_TYPE_TEXT[order.itemType] || order.itemType }} · {{ order.weightKg }}kg</text>
      </view>
      <view v-if="order.remark" class="row">
        <text class="row-title">备注</text>
        <text class="row-value">{{ order.remark }}</text>
      </view>
      <view class="row">
        <text class="row-title">距离</text>
        <text class="row-value">{{ distanceKmLabel(order.distanceM) }}</text>
      </view>
    </view>

    <view v-if="order" class="card">
      <text class="section-title">费用与支付</text>
      <view class="row">
        <text class="row-title">订单金额</text>
        <text class="row-value amount">¥{{ formatYuan(order.totalCents) }}</text>
      </view>
      <view class="row">
        <text class="row-title">平台服务费</text>
        <text class="row-value">¥{{ formatYuan(order.pricing.platformFeeCents) }}</text>
      </view>
      <view class="row">
        <text class="row-title">骑士收入</text>
        <text class="row-value">¥{{ formatYuan(order.pricing.riderIncomeCents) }}</text>
      </view>
      <view v-for="payment in order.payments" :key="payment.paymentNo" class="row">
        <text class="row-title">支付单</text>
        <text class="row-value">
          {{ payment.paymentNo }} · {{ payment.status === 'paid' ? '已支付' : payment.status }}
        </text>
      </view>
      <view v-if="order.refund" class="refund-box">
        <text class="refund-title">已退款 ¥{{ formatYuan(order.refund.amountCents) }}</text>
        <text class="refund-desc">{{ order.refund.reason }} · {{ formatDateTime(order.refund.refundedAt) }}</text>
        <text class="refund-desc">流水 {{ order.refund.refundNo }}</text>
      </view>
    </view>

    <view v-if="order && (order.pickupPhoto || order.deliveryPhoto)" class="card">
      <text class="section-title">配送凭证</text>
      <view class="proof-row">
        <view v-if="order.pickupPhoto" class="proof-item">
          <image class="proof-img" :src="fileUrl(order.pickupPhoto)" mode="aspectFill" />
          <text class="proof-label">取件</text>
        </view>
        <view v-if="order.deliveryPhoto" class="proof-item">
          <image class="proof-img" :src="fileUrl(order.deliveryPhoto)" mode="aspectFill" />
          <text class="proof-label">送达</text>
        </view>
      </view>
      <text v-if="order.deliveryNote" class="muted">送达说明：{{ order.deliveryNote }}</text>
    </view>

    <view v-if="order && order.review" class="card">
      <text class="section-title">用户评价</text>
      <text class="review-stars">{{ starText(order.review.rating) }}</text>
      <view v-if="order.review.tags.length > 0" class="tag-list">
        <text v-for="tag in order.review.tags" :key="tag" class="tag">
          {{ REVIEW_TAG_TEXT[tag] || tag }}
        </text>
      </view>
      <text v-if="order.review.content" class="review-content">{{ order.review.content }}</text>
    </view>

    <view v-if="order && order.tickets.length > 0" class="card">
      <text class="section-title">关联工单</text>
      <view
        v-for="ticket in order.tickets"
        :key="ticket.id"
        class="ticket-row"
        @tap="goTicket(ticket.id)"
      >
        <view>
          <text class="ticket-no">{{ ticket.ticketNo }}</text>
          <text class="ticket-desc">{{ ticket.description }}</text>
        </view>
        <text class="ticket-status">{{ APPEAL_STATUS_TEXT[ticket.status] || ticket.status }}</text>
      </view>
    </view>

    <view v-if="order" class="card">
      <text class="section-title">状态流水</text>
      <view v-for="(log, index) in order.statusLogs" :key="index" class="log-row">
        <text class="log-time">{{ formatDateTime(log.createdAt) }}</text>
        <text class="log-text">{{ log.remark || `${log.fromStatus} → ${log.toStatus}` }}</text>
      </view>
    </view>

    <view v-if="order && hasActions" class="bottom-bar">
      <view v-if="canForceCancel" class="btn-ghost" @tap="onForceCancel">强制取消</view>
      <view v-if="canRefund" class="btn-ghost" @tap="onRefund">全额退款</view>
      <view v-if="canIssueCoupon" class="btn-ghost" @tap="onIssueCoupon">发放补偿券</view>
      <view v-if="canArbitrate" class="btn-primary" @tap="onArbitrate">介入仲裁</view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { onLoad } from '@dcloudio/uni-app';
import {
  arbitrateOrder,
  CsOrderDetail,
  forceCancelOrder,
  getCsOrderDetail,
  issueCsCoupon,
  refundCsOrder,
} from '@/api/cs';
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
  REVIEW_TAG_TEXT,
} from '@/utils/order';

const orderId = ref(0);
const order = ref<CsOrderDetail | null>(null);
const acting = ref(false);

const ACTIVE_TICKET_STATUS = ['open', 'processing', 'escalated'];

const hasActiveAppeal = computed(() =>
  (order.value?.tickets || []).some(
    (ticket) => ticket.type === 'appeal' && ACTIVE_TICKET_STATUS.includes(ticket.status),
  ),
);

const canForceCancel = computed(() =>
  ['PENDING_PAYMENT', 'PENDING_ACCEPT', 'ACCEPTED', 'PICKED_UP', 'DELIVERED'].includes(
    order.value?.status || '',
  ),
);

const canRefund = computed(() => {
  if (!order.value || order.value.refund) return false;
  const paid = order.value.payments.some((item) => item.status === 'paid');
  return (
    paid &&
    ['PENDING_ACCEPT', 'ACCEPTED', 'PICKED_UP', 'DELIVERED', 'COMPLETED'].includes(
      order.value.status,
    )
  );
});

const canArbitrate = computed(() => {
  if (!order.value || hasActiveAppeal.value) return false;
  if (['PICKED_UP', 'DELIVERED'].includes(order.value.status)) return true;
  if (order.value.status !== 'COMPLETED' || !order.value.completedAt) return false;
  return Date.now() - new Date(order.value.completedAt).getTime() <= 24 * 60 * 60 * 1000;
});

const canIssueCoupon = computed(() => Boolean(order.value));

const hasActions = computed(
  () =>
    canForceCancel.value ||
    canRefund.value ||
    canIssueCoupon.value ||
    canArbitrate.value,
);

const COUPON_STATUS_TEXT: Record<string, string> = {
  unused: '待使用',
  used: '已使用',
  expired: '已过期',
};

const VIOLATION_ACTION_TEXT: Record<string, string> = {
  record: '记录',
  warning: '警告',
  ban: '封禁',
  unban: '解封',
};

onLoad((options) => {
  if (!authState.token || !['cs', 'admin'].includes(authState.user?.role || '')) {
    uni.reLaunch({ url: '/pages/index/index' });
    return;
  }
  orderId.value = Number(options?.id || 0);
  void load();
});

async function load() {
  try {
    order.value = await getCsOrderDetail(orderId.value);
  } catch (err) {
    toastError(err);
  }
}

function call(phone: string) {
  uni.makePhoneCall({ phoneNumber: phone });
}

function starText(rating: number): string {
  return '★★★★★'.slice(0, rating) + '☆☆☆☆☆'.slice(0, 5 - rating);
}

function goTicket(id: number) {
  uni.navigateTo({ url: `/packages/cs/pages/ticket/detail?id=${id}` });
}

function promptReason(title: string, placeholder: string, minLength: number, onConfirm: (value: string) => void) {
  uni.showModal({
    title,
    editable: true,
    placeholderText: placeholder,
    success: (res) => {
      if (!res.confirm) return;
      const value = (res.content || '').trim();
      if (value.length < minLength) {
        toastError(new Error(`请至少填写 ${minLength} 个字`));
        return;
      }
      onConfirm(value);
    },
  });
}

function onForceCancel() {
  if (acting.value) return;
  uni.showActionSheet({
    itemList: ['用户责任', '骑士责任', '平台责任'],
    success: (sheet) => {
      const responsibility = (['user', 'rider', 'platform'] as const)[sheet.tapIndex];
      promptReason('强制取消订单', '请填写取消原因', 2, async (reason) => {
        acting.value = true;
        try {
          await forceCancelOrder(orderId.value, { reason, responsibility });
          toastSuccess('订单已取消');
          await load();
        } catch (err) {
          toastError(err);
        } finally {
          acting.value = false;
        }
      });
    },
  });
}

function onRefund() {
  if (acting.value) return;
  promptReason('全额退款', '请填写退款原因', 2, async (reason) => {
    acting.value = true;
    try {
      await refundCsOrder(orderId.value, { reason });
      toastSuccess('退款成功');
      await load();
    } catch (err) {
      toastError(err);
    } finally {
      acting.value = false;
    }
  });
}

function onIssueCoupon() {
  if (acting.value) return;
  uni.showModal({
    title: '发放补偿券',
    editable: true,
    placeholderText: '请输入券面额（元，1–10）',
    success: (res) => {
      if (!res.confirm) return;
      const yuan = Number((res.content || '').trim());
      if (!Number.isFinite(yuan) || yuan < 1 || yuan > 10) {
        toastError(new Error('券面额需在 1–10 元之间'));
        return;
      }
      const amountCents = Math.round(yuan * 100);
      promptReason('发放补偿券', '请填写发放原因', 2, async (remark) => {
        acting.value = true;
        try {
          await issueCsCoupon({ orderId: orderId.value, amountCents, remark });
          toastSuccess('补偿券已发放');
          await load();
        } catch (err) {
          toastError(err);
        } finally {
          acting.value = false;
        }
      });
    },
  });
}

function onArbitrate() {
  if (acting.value) return;
  promptReason('介入仲裁', '请填写介入原因（10–500 字）', 10, async (description) => {
    acting.value = true;
    try {
      await arbitrateOrder(orderId.value, { description });
      toastSuccess('已进入仲裁');
      await load();
    } catch (err) {
      toastError(err);
    } finally {
      acting.value = false;
    }
  });
}
</script>

<style scoped>
.detail-page {
  padding-bottom: 180rpx;
}

.status-card {
  padding: 36rpx 32rpx;
  border-radius: 24rpx;
  background: linear-gradient(135deg, #1f7ae0 0%, #155bb5 100%);
  color: #ffffff;
}

.status-title {
  display: block;
  font-size: 38rpx;
  font-weight: 600;
}

.status-no {
  display: block;
  margin-top: 12rpx;
  font-size: 24rpx;
  opacity: 0.85;
}

.status-time {
  display: block;
  margin-top: 6rpx;
  font-size: 22rpx;
  opacity: 0.75;
}

.row {
  display: flex;
  justify-content: space-between;
  gap: 24rpx;
  padding: 12rpx 0;
}

.row-title {
  color: #8a9099;
  font-size: 24rpx;
}

.row-value {
  flex: 1;
  text-align: right;
  color: #1f2329;
  font-size: 24rpx;
}

.amount {
  color: #ff6a00;
  font-weight: 600;
}

.link {
  margin-left: 12rpx;
  color: #1f7ae0;
}

.addr-block {
  display: flex;
  gap: 16rpx;
  padding: 16rpx 0;
}

.addr-tag {
  width: 40rpx;
  height: 40rpx;
  border-radius: 50%;
  color: #ffffff;
  font-size: 22rpx;
  text-align: center;
  line-height: 40rpx;
}

.addr-tag.pickup {
  background: #1f7ae0;
}

.addr-tag.delivery {
  background: #ff6a00;
}

.addr-main {
  flex: 1;
}

.addr-text {
  display: block;
  color: #1f2329;
  font-size: 26rpx;
}

.addr-sub {
  display: block;
  margin-top: 6rpx;
  color: #8a9099;
  font-size: 22rpx;
}

.refund-box {
  margin-top: 16rpx;
  padding: 16rpx 20rpx;
  border-radius: 12rpx;
  background: #f0f7ff;
}

.refund-title {
  display: block;
  color: #1f7ae0;
  font-size: 26rpx;
  font-weight: 500;
}

.refund-desc {
  display: block;
  margin-top: 6rpx;
  color: #6b7280;
  font-size: 22rpx;
}

.proof-row {
  display: flex;
  gap: 20rpx;
  margin-top: 12rpx;
}

.proof-item {
  width: 200rpx;
}

.proof-img {
  width: 200rpx;
  height: 200rpx;
  border-radius: 12rpx;
}

.proof-label {
  display: block;
  margin-top: 6rpx;
  text-align: center;
  color: #8a9099;
  font-size: 22rpx;
}

.review-stars {
  display: block;
  margin-top: 12rpx;
  color: #ff9f1c;
  font-size: 28rpx;
  letter-spacing: 2rpx;
}

.tag-list {
  display: flex;
  flex-wrap: wrap;
  gap: 12rpx;
  margin-top: 12rpx;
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
  margin-top: 12rpx;
  color: #1f2329;
  font-size: 26rpx;
  line-height: 40rpx;
}

.ticket-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 20rpx;
  padding: 18rpx 0;
  border-bottom: 1rpx solid #f0f1f3;
}

.ticket-row:last-child {
  border-bottom: none;
}

.ticket-no {
  display: block;
  color: #1f2329;
  font-size: 24rpx;
}

.ticket-desc {
  display: block;
  margin-top: 6rpx;
  color: #8a9099;
  font-size: 22rpx;
}

.ticket-status {
  color: #d97706;
  font-size: 22rpx;
}

.log-row {
  display: flex;
  gap: 20rpx;
  padding: 10rpx 0;
}

.log-time {
  flex: none;
  width: 220rpx;
  color: #8a9099;
  font-size: 22rpx;
}

.log-text {
  flex: 1;
  color: #4e5661;
  font-size: 22rpx;
}

.bottom-bar {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  display: flex;
  gap: 20rpx;
  padding: 20rpx 32rpx calc(20rpx + env(safe-area-inset-bottom));
  background: #ffffff;
  box-shadow: 0 -6rpx 24rpx rgba(31, 35, 41, 0.06);
}

.bottom-bar .btn-ghost,
.bottom-bar .btn-primary {
  flex: 1;
  margin-top: 0;
}

.danger {
  color: #e5484d;
}

.warn-box {
  margin-top: 12rpx;
  padding: 12rpx 20rpx;
  border-radius: 12rpx;
  background: #fff1f0;
}

.warn-title {
  color: #e5484d;
  font-size: 22rpx;
}

.violation-list {
  margin-top: 12rpx;
}

.violation-item {
  display: block;
  padding: 6rpx 0;
  color: #8a9099;
  font-size: 22rpx;
  line-height: 34rpx;
}

.coupon-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20rpx;
  padding: 16rpx 0;
  border-bottom: 1rpx solid #f0f1f3;
}

.coupon-row:last-child {
  border-bottom: none;
}

.coupon-main {
  flex: 1;
}

.coupon-amount {
  display: block;
  color: #e07b0a;
  font-size: 28rpx;
  font-weight: 600;
}

.coupon-meta {
  display: block;
  margin-top: 6rpx;
  color: #8a9099;
  font-size: 22rpx;
}

.coupon-status {
  color: #ff6a00;
  font-size: 22rpx;
}
</style>
