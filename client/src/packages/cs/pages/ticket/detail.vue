<template>
  <view class="page detail-page">
    <view v-if="ticket" class="status-card" :class="ticket.status">
      <text class="status-title">
        {{ ticket.type === 'appeal' ? '用户申诉' : '差评投诉' }} ·
        {{ APPEAL_STATUS_TEXT[ticket.status] || ticket.status }}
      </text>
      <text class="status-no">{{ ticket.ticketNo }}</text>
      <text class="status-time">提交 {{ formatDateTime(ticket.createdAt) }}</text>
    </view>

    <view v-if="ticket" class="card">
      <text class="section-title">问题描述</text>
      <text class="desc">{{ ticket.description }}</text>
      <view v-if="ticket.images.length > 0" class="image-row">
        <image
          v-for="img in ticket.images"
          :key="img"
          class="image"
          :src="fileUrl(img)"
          mode="aspectFill"
          @tap="preview(img)"
        />
      </view>
    </view>

    <view v-if="ticket && ticket.order" class="card">
      <view class="section-head">
        <text class="section-title">关联订单</text>
        <text class="link" @tap="goOrder">查看订单</text>
      </view>
      <view class="row">
        <text class="row-title">订单号</text>
        <text class="row-value">{{ ticket.order.orderNo }}</text>
      </view>
      <view class="row">
        <text class="row-title">订单状态</text>
        <text class="row-value">{{ ORDER_STATUS_TEXT[ticket.order.status] || ticket.order.status }}</text>
      </view>
      <view class="row">
        <text class="row-title">订单金额</text>
        <text class="row-value amount">¥{{ formatYuan(ticket.order.totalCents) }}</text>
      </view>
      <view class="row">
        <text class="row-title">下单时间</text>
        <text class="row-value">{{ formatDateTime(ticket.order.createdAt) }}</text>
      </view>
      <view class="row">
        <text class="row-title">配送路线</text>
        <text class="row-value">{{ ticket.order.pickupAddress }} → {{ ticket.order.deliveryAddress }}</text>
      </view>
    </view>

    <view v-if="ticket" class="card">
      <text class="section-title">用户与骑士</text>
      <view class="row">
        <text class="row-title">用户</text>
        <text class="row-value">
          {{ ticket.user?.nickname || '未设置昵称' }} · {{ ticket.user?.phone || '-' }}
        </text>
      </view>
      <view class="row">
        <text class="row-title">骑士</text>
        <text class="row-value">
          {{ ticket.rider ? `${ticket.rider.realName} · ${ticket.rider.rating} 分` : '未接单' }}
        </text>
      </view>
      <view v-if="ticket.result" class="result-box">
        <text class="result-title">裁定结果：{{ RESULT_TEXT[ticket.result] || ticket.result }}</text>
        <text class="result-desc">{{ ticket.resultRemark }}</text>
        <text class="result-desc">处理时间 {{ formatDateTime(ticket.closedAt || '') }}</text>
      </view>
    </view>

    <view v-if="ticket && ticket.history.length > 0" class="card">
      <text class="section-title">历史工单</text>
      <view v-for="item in ticket.history" :key="item.id" class="history-row">
        <view>
          <text class="history-type">{{ item.type === 'appeal' ? '申诉' : '投诉' }}</text>
          <text class="history-desc">{{ item.description }}</text>
        </view>
        <text class="history-status">{{ APPEAL_STATUS_TEXT[item.status] || item.status }}</text>
      </view>
    </view>

    <view v-if="ticket && isActive" class="bottom-bar">
      <view class="btn-ghost" @tap="onResolve('reject')">驳回申诉</view>
      <view class="btn-ghost" @tap="onCompensate">发放补偿券</view>
      <view class="btn-primary" @tap="onResolve('refund')">裁定全额退款</view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { onLoad } from '@dcloudio/uni-app';
import { CsTicketDetail, getCsTicket, resolveCsTicket } from '@/api/cs';
import { fileUrl } from '@/api/upload';
import { authState } from '@/store/auth';
import { toastError, toastSuccess } from '@/utils/feedback';
import { APPEAL_STATUS_TEXT, formatDateTime, formatYuan, ORDER_STATUS_TEXT } from '@/utils/order';

const ticketId = ref(0);
const ticket = ref<CsTicketDetail | null>(null);
const acting = ref(false);

const isActive = computed(() =>
  ['open', 'processing', 'escalated'].includes(ticket.value?.status || ''),
);

const RESULT_TEXT: Record<string, string> = {
  refund: '全额退款',
  reject: '驳回',
  compensation: '发放补偿券',
};

onLoad((options) => {
  if (!authState.token || !['cs', 'admin'].includes(authState.user?.role || '')) {
    uni.reLaunch({ url: '/pages/index/index' });
    return;
  }
  ticketId.value = Number(options?.id || 0);
  void load();
});

async function load() {
  try {
    ticket.value = await getCsTicket(ticketId.value);
  } catch (err) {
    toastError(err);
  }
}

function goOrder() {
  if (!ticket.value?.order) return;
  uni.navigateTo({ url: `/packages/cs/pages/order/detail?id=${ticket.value.order.id}` });
}

function preview(src: string) {
  if (!ticket.value) return;
  uni.previewImage({ urls: ticket.value.images.map(fileUrl), current: fileUrl(src) });
}

function onResolve(result: 'refund' | 'reject') {
  if (acting.value || !ticket.value) return;
  uni.showModal({
    title: result === 'refund' ? '裁定全额退款' : '驳回申诉',
    editable: true,
    placeholderText: result === 'refund' ? '请填写退款说明' : '请填写驳回理由',
    success: async (res) => {
      if (!res.confirm) return;
      const remark = (res.content || '').trim();
      if (remark.length < 2) {
        toastError(new Error('请至少填写 2 个字'));
        return;
      }
      acting.value = true;
      try {
        await resolveCsTicket(ticket.value!.id, { result, remark });
        toastSuccess('已裁定');
        await load();
      } catch (err) {
        toastError(err);
      } finally {
        acting.value = false;
      }
    },
  });
}

function onCompensate() {
  if (acting.value || !ticket.value) return;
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
      uni.showModal({
        title: '补偿券发放原因',
        editable: true,
        placeholderText: '请填写发放原因',
        success: async (res2) => {
          if (!res2.confirm) return;
          const remark = (res2.content || '').trim();
          if (remark.length < 2) {
            toastError(new Error('请至少填写 2 个字'));
            return;
          }
          acting.value = true;
          try {
            await resolveCsTicket(ticket.value!.id, {
              result: 'compensation',
              remark,
              amountCents,
            });
            toastSuccess('已裁定发放补偿券');
            await load();
          } catch (err) {
            toastError(err);
          } finally {
            acting.value = false;
          }
        },
      });
    },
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
  background: linear-gradient(135deg, #ff9f43 0%, #e07b0a 100%);
  color: #ffffff;
}

.status-card.resolved {
  background: linear-gradient(135deg, #4fbf7b 0%, #2f9e5f 100%);
}

.status-card.escalated {
  background: linear-gradient(135deg, #f06a6a 0%, #cf3f3f 100%);
}

.status-title {
  display: block;
  font-size: 34rpx;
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

.desc {
  display: block;
  margin-top: 12rpx;
  color: #1f2329;
  font-size: 26rpx;
  line-height: 40rpx;
}

.image-row {
  display: flex;
  gap: 16rpx;
  margin-top: 20rpx;
}

.image {
  width: 180rpx;
  height: 180rpx;
  border-radius: 12rpx;
}

.section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.section-head .section-title {
  margin-bottom: 0;
}

.link {
  color: #1f7ae0;
  font-size: 24rpx;
}

.row {
  display: flex;
  justify-content: space-between;
  gap: 24rpx;
  padding: 12rpx 0;
}

.row-title {
  flex: none;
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

.result-box {
  margin-top: 16rpx;
  padding: 16rpx 20rpx;
  border-radius: 12rpx;
  background: #f7f8fa;
}

.result-title {
  display: block;
  color: #1f2329;
  font-size: 26rpx;
  font-weight: 500;
}

.result-desc {
  display: block;
  margin-top: 6rpx;
  color: #6b7280;
  font-size: 22rpx;
}

.history-row {
  display: flex;
  justify-content: space-between;
  gap: 20rpx;
  padding: 16rpx 0;
  border-bottom: 1rpx solid #f0f1f3;
}

.history-row:last-child {
  border-bottom: none;
}

.history-type {
  display: block;
  color: #1f2329;
  font-size: 24rpx;
}

.history-desc {
  display: block;
  margin-top: 6rpx;
  color: #8a9099;
  font-size: 22rpx;
}

.history-status {
  color: #d97706;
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
</style>
