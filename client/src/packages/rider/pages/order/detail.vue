<template>
  <view class="page detail-page">
    <view v-if="!order" class="empty">{{ loading ? '加载中…' : '订单不存在' }}</view>

    <template v-else>
      <view class="status-hero" :class="statusHeroClass">
        <text class="status-title">{{ ORDER_STATUS_TEXT[order.status] || order.status }}</text>
        <text class="status-desc">{{ statusDesc }}</text>
        <view v-if="order.status === 'ACCEPTED' || order.status === 'PICKED_UP'" class="track-line">
          <text>位置上报中（每 15 秒）</text>
          <text v-if="order.latestTrack">· {{ formatDateTime(order.latestTrack.reportedAt) }}</text>
        </view>
      </view>

      <view class="card">
        <view class="order-head">
          <text class="order-no">{{ order.orderNo }}</text>
          <text class="amount">预计收入 ¥{{ formatYuan(order.pricing.riderIncomeCents) }}</text>
        </view>
        <view class="meta-row">
          <text>{{ ITEM_TYPE_TEXT[order.itemType] || order.itemType }}</text>
          <text>·</text>
          <text>{{ order.weightKg }} kg</text>
          <text>·</text>
          <text>{{ distanceKmLabel(order.distanceM) }}</text>
        </view>
        <text v-if="order.remark" class="remark">备注：{{ order.remark }}</text>
      </view>

      <view class="card">
        <view class="address-block">
          <view class="address-head">
            <text class="dot dot-pickup">取</text>
            <text class="address-title">{{ order.pickup.name }} {{ maskPhone(order.pickup.phone) }}</text>
            <view class="call-btn" @tap="callPhone(order.pickup.phone)">拨打</view>
          </view>
          <text class="address-text">{{ order.pickup.address }}</text>
          <text v-if="order.arrivedAt" class="address-hint">已到达 {{ formatDateTime(order.arrivedAt) }}</text>
        </view>

        <view class="address-block">
          <view class="address-head">
            <text class="dot dot-delivery">送</text>
            <text class="address-title">{{ order.delivery.name }} {{ maskPhone(order.delivery.phone) }}</text>
            <view class="call-btn" @tap="callPhone(order.delivery.phone)">拨打</view>
          </view>
          <text class="address-text">{{ order.delivery.address }}</text>
        </view>
      </view>

      <view v-if="order.status === 'ACCEPTED'" class="card">
        <text class="section-title">取件操作</text>

        <view v-if="!order.arrivedAt" class="btn-primary action-btn" @tap="onArrive">已到达取件点</view>

        <view class="field">
          <text class="field-label">取件码（与照片至少填一项）</text>
          <input v-model="pickupCode" class="field-input" placeholder="请输入用户提供的取件码" maxlength="32" />
        </view>

        <view class="photo-row">
          <image v-if="pickupPhoto" class="photo" :src="fileUrl(pickupPhoto)" mode="aspectFill" @tap="choosePickupPhoto" />
          <view v-else class="photo-placeholder" @tap="choosePickupPhoto">
            {{ uploadingPickup ? '上传中…' : '+ 取件照片' }}
          </view>
        </view>

        <view class="btn-primary action-btn" @tap="onPickup">确认取件</view>
        <view class="btn-ghost" @tap="onCancel">取消订单</view>
      </view>

      <view v-if="order.status === 'PICKED_UP'" class="card">
        <text class="section-title">送达操作</text>

        <view class="photo-row">
          <image v-if="deliveryPhoto" class="photo" :src="fileUrl(deliveryPhoto)" mode="aspectFill" @tap="chooseDeliveryPhoto" />
          <view v-else class="photo-placeholder" @tap="chooseDeliveryPhoto">
            {{ uploadingDelivery ? '上传中…' : '+ 送达凭证照片（必填）' }}
          </view>
        </view>

        <view class="field">
          <text class="field-label">送达说明（选填）</text>
          <input v-model="deliveryNoteInput" class="field-input" placeholder="如：已放前台、联系用户当面交接" maxlength="100" />
        </view>

        <view class="btn-primary action-btn" :class="{ disabled: !deliveryPhoto }" @tap="onDeliver">
          确认送达
        </view>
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

      <view v-if="order.statusLogs && order.statusLogs.length > 0" class="card">
        <text class="section-title">订单动态</text>
        <view v-for="(log, index) in order.statusLogs" :key="index" class="log-row">
          <view class="log-dot" />
          <view class="log-body">
            <text class="log-text">{{ log.remark || `${ORDER_STATUS_TEXT[log.fromStatus]} → ${ORDER_STATUS_TEXT[log.toStatus]}` }}</text>
            <text class="log-time">{{ formatDateTime(log.createdAt) }}</text>
          </view>
        </view>
      </view>
    </template>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { onHide, onLoad, onUnload, onShow } from '@dcloudio/uni-app';
import { adapter } from '@/adapters';
import {
  arrivePickup,
  cancelRiderOrder,
  deliverOrder,
  getRiderOrderDetail,
  pickupOrder,
  reportTrack,
  RiderOrder,
} from '@/api/rider';
import { fileUrl, uploadImage } from '@/api/upload';
import { toastError, toastSuccess } from '@/utils/feedback';
import { distanceKmLabel, formatDateTime, formatYuan, ITEM_TYPE_TEXT, ORDER_STATUS_TEXT } from '@/utils/order';

const orderId = ref(0);
const order = ref<RiderOrder | null>(null);
const loading = ref(false);

const pickupCode = ref('');
const pickupPhoto = ref('');
const uploadingPickup = ref(false);

const deliveryPhoto = ref('');
const deliveryNoteInput = ref('');
const uploadingDelivery = ref(false);

let trackTimer: ReturnType<typeof setInterval> | null = null;

const statusHeroClass = computed(() => {
  const status = order.value?.status;
  if (status === 'COMPLETED') return 'hero-done';
  if (status === 'DELIVERED') return 'hero-delivered';
  return 'hero-active';
});

const statusDesc = computed(() => {
  const value = order.value;
  if (!value) return '';
  if (value.status === 'ACCEPTED') {
    return value.arrivedAt ? '已到达取件点，请确认取件' : '请尽快前往取件点，并联系寄件人';
  }
  if (value.status === 'PICKED_UP') return '物品已取件，配送中，请按时送达';
  if (value.status === 'DELIVERED') return '已送达，等待用户确认收货';
  if (value.status === 'COMPLETED') return '订单已完成，收益已入账';
  return ORDER_STATUS_TEXT[value.status] || value.status;
});

onLoad((options) => {
  orderId.value = Number(options?.id || 0);
});

onShow(() => {
  void load();
});

onHide(() => {
  stopTracking();
});

onUnload(() => {
  stopTracking();
});

function maskPhone(phone: string) {
  if (!phone || phone.length < 7) return phone || '';
  return `${phone.slice(0, 3)}****${phone.slice(-4)}`;
}

async function load() {
  if (!orderId.value) return;
  loading.value = true;
  try {
    order.value = await getRiderOrderDetail(orderId.value);
    syncTracking();
  } catch (err) {
    toastError(err);
  } finally {
    loading.value = false;
  }
}

function syncTracking() {
  const status = order.value?.status;
  if (status === 'ACCEPTED' || status === 'PICKED_UP') {
    startTracking();
  } else {
    stopTracking();
  }
}

function startTracking() {
  if (trackTimer) return;
  void reportOnce();
  trackTimer = setInterval(() => {
    void reportOnce();
  }, 15000);
}

function stopTracking() {
  if (trackTimer) {
    clearInterval(trackTimer);
    trackTimer = null;
  }
}

async function reportOnce() {
  if (!orderId.value) return;
  try {
    const location = await adapter.getLocation();
    await reportTrack(orderId.value, location.lng, location.lat);
  } catch {
    // 定位失败或上报过频时静默跳过，不阻断配送操作
  }
}

function callPhone(phone: string) {
  if (!phone) return;
  uni.makePhoneCall({ phoneNumber: phone, fail: () => undefined });
}

async function onArrive() {
  try {
    order.value = await arrivePickup(orderId.value);
    toastSuccess('已标记到达取件点');
  } catch (err) {
    toastError(err);
  }
}

function chooseImage(): Promise<string | undefined> {
  return new Promise((resolve) => {
    uni.chooseImage({
      count: 1,
      sizeType: ['compressed'],
      sourceType: ['camera', 'album'],
      success: (res) => resolve(res.tempFilePaths[0]),
      fail: () => resolve(undefined),
    });
  });
}

async function choosePickupPhoto() {
  if (uploadingPickup.value) return;
  const path = await chooseImage();
  if (!path) return;
  uploadingPickup.value = true;
  try {
    pickupPhoto.value = await uploadImage(path);
  } catch (err) {
    toastError(err);
  } finally {
    uploadingPickup.value = false;
  }
}

async function chooseDeliveryPhoto() {
  if (uploadingDelivery.value) return;
  const path = await chooseImage();
  if (!path) return;
  uploadingDelivery.value = true;
  try {
    deliveryPhoto.value = await uploadImage(path);
  } catch (err) {
    toastError(err);
  } finally {
    uploadingDelivery.value = false;
  }
}

async function onPickup() {
  if (!pickupCode.value.trim() && !pickupPhoto.value) {
    toastError(new Error('请输入取件码或上传取件照片'));
    return;
  }
  try {
    order.value = await pickupOrder(orderId.value, {
      code: pickupCode.value.trim() || undefined,
      photo: pickupPhoto.value || undefined,
    });
    pickupCode.value = '';
    pickupPhoto.value = '';
    toastSuccess('取件成功，开始配送');
  } catch (err) {
    toastError(err);
  }
}

async function onDeliver() {
  if (!deliveryPhoto.value) {
    toastError(new Error('请上传送达凭证照片'));
    return;
  }
  try {
    order.value = await deliverOrder(orderId.value, {
      photo: deliveryPhoto.value,
      note: deliveryNoteInput.value.trim() || undefined,
    });
    toastSuccess('已确认送达');
    syncTracking();
  } catch (err) {
    toastError(err);
  }
}

const cancelReasons = ['车辆故障', '联系不上用户', '物品违规', '其他'];
const cancelKeys: ('vehicle' | 'contact' | 'item' | 'other')[] = [
  'vehicle',
  'contact',
  'item',
  'other',
];

function onCancel() {
  uni.showActionSheet({
    itemList: cancelReasons,
    success: (res) => {
      const reason = cancelKeys[res.tapIndex];
      if (!reason) return;
      uni.showModal({
        title: '确认取消订单',
        content: '取消后订单将回到订单池，当日取消满 3 次将禁止接单至次日 0 点。',
        success: async (modal) => {
          if (!modal.confirm) return;
          try {
            await cancelRiderOrder(orderId.value, reason);
            toastSuccess('已取消，订单回到订单池');
            setTimeout(() => {
              uni.redirectTo({ url: '/packages/rider/pages/pool/index' });
            }, 500);
          } catch (err) {
            toastError(err);
          }
        },
      });
    },
  });
}
</script>

<style scoped>
.detail-page {
  padding-bottom: 60rpx;
}

.status-hero {
  padding: 36rpx;
  border-radius: 24rpx;
  color: #ffffff;
  background: linear-gradient(135deg, #ff8a3d 0%, #ff6a00 100%);
  box-shadow: 0 16rpx 40rpx rgba(255, 106, 0, 0.18);
}

.hero-delivered {
  background: linear-gradient(135deg, #4d94ff 0%, #1f7ae0 100%);
  box-shadow: 0 16rpx 40rpx rgba(31, 122, 224, 0.18);
}

.hero-done {
  background: linear-gradient(135deg, #4fbf7b 0%, #2f9e5f 100%);
  box-shadow: 0 16rpx 40rpx rgba(47, 158, 95, 0.18);
}

.status-title {
  display: block;
  font-size: 40rpx;
  font-weight: 600;
}

.status-desc {
  display: block;
  margin-top: 12rpx;
  font-size: 26rpx;
  line-height: 38rpx;
  opacity: 0.9;
}

.track-line {
  display: flex;
  gap: 8rpx;
  margin-top: 16rpx;
  font-size: 22rpx;
  opacity: 0.85;
}

.order-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.order-no {
  color: #8a9099;
  font-size: 24rpx;
}

.amount {
  color: #ff6a00;
  font-size: 28rpx;
  font-weight: 600;
}

.meta-row {
  display: flex;
  gap: 10rpx;
  margin-top: 16rpx;
  color: #4e5661;
  font-size: 24rpx;
}

.remark {
  display: block;
  margin-top: 16rpx;
  padding: 16rpx 20rpx;
  border-radius: 12rpx;
  background: #f7f8fa;
  color: #4e5661;
  font-size: 24rpx;
  line-height: 36rpx;
}

.address-block + .address-block {
  margin-top: 28rpx;
  padding-top: 28rpx;
  border-top: 1rpx solid #f0f1f3;
}

.address-head {
  display: flex;
  align-items: center;
}

.dot {
  width: 38rpx;
  height: 38rpx;
  margin-right: 14rpx;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #ffffff;
  font-size: 20rpx;
}

.dot-pickup {
  background: #ff6a00;
}

.dot-delivery {
  background: #1f7ae0;
}

.address-title {
  flex: 1;
  color: #1f2329;
  font-size: 28rpx;
  font-weight: 500;
}

.call-btn {
  padding: 8rpx 24rpx;
  border-radius: 28rpx;
  border: 1rpx solid #ffd2b3;
  color: #ff6a00;
  font-size: 24rpx;
}

.address-text {
  display: block;
  margin-top: 12rpx;
  color: #4e5661;
  font-size: 26rpx;
  line-height: 38rpx;
}

.address-hint {
  display: block;
  margin-top: 8rpx;
  color: #2f9e5f;
  font-size: 24rpx;
}

.action-btn {
  margin-top: 28rpx;
}

.photo-row {
  margin-top: 24rpx;
}

.photo,
.photo-placeholder {
  width: 220rpx;
  height: 160rpx;
  border-radius: 16rpx;
}

.photo-placeholder {
  display: flex;
  align-items: center;
  justify-content: center;
  border: 1rpx dashed #c0c4cc;
  color: #8a9099;
  font-size: 24rpx;
  text-align: center;
  padding: 0 12rpx;
}

.proof-image {
  width: 100%;
  margin-top: 16rpx;
  border-radius: 16rpx;
}

.log-row {
  display: flex;
  margin-top: 24rpx;
}

.log-dot {
  width: 14rpx;
  height: 14rpx;
  margin: 12rpx 16rpx 0 0;
  border-radius: 50%;
  background: #ff6a00;
}

.log-body {
  flex: 1;
}

.log-text {
  display: block;
  color: #1f2329;
  font-size: 26rpx;
}

.log-time {
  display: block;
  margin-top: 6rpx;
  color: #8a9099;
  font-size: 22rpx;
}
</style>
