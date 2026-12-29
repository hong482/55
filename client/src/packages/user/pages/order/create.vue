<template>
  <view class="page create-page">
    <view v-if="loading" class="empty">加载中…</view>

    <template v-else>
      <view v-if="addresses.length === 0" class="card empty-card">
        <text class="empty-title">还没有可用地址</text>
        <text class="muted">添加取件与收件地址后即可试算价格</text>
        <view class="btn-primary empty-btn" @tap="goAddressEdit">添加地址</view>
      </view>

      <template v-else>
        <view class="card">
          <view class="field-header">
            <text class="section-title">取件信息</text>
            <text class="link" @tap="openSheet('pickup')">切换</text>
          </view>
          <view class="addr" @tap="openSheet('pickup')">
            <view class="addr-line">
              <text class="addr-name">{{ pickupAddress?.contactName || '未选择' }}</text>
              <text v-if="pickupAddress" class="addr-phone">{{ pickupAddress.contactPhone }}</text>
            </view>
            <text class="addr-detail">{{ pickupAddress ? fullAddress(pickupAddress) : '点击选择取件地址' }}</text>
          </view>

          <view class="divider addr-divider" />

          <view class="field-header">
            <text class="section-title">收件信息</text>
            <text class="link" @tap="openSheet('delivery')">切换</text>
          </view>
          <view class="addr" @tap="openSheet('delivery')">
            <view class="addr-line">
              <text class="addr-name">{{ deliveryAddress?.contactName || '未选择' }}</text>
              <text v-if="deliveryAddress" class="addr-phone">{{ deliveryAddress.contactPhone }}</text>
            </view>
            <text class="addr-detail">{{ deliveryAddress ? fullAddress(deliveryAddress) : '点击选择收件地址' }}</text>
          </view>
        </view>

        <view class="card">
          <text class="section-title">物品信息</text>

          <view class="field">
            <text class="field-label">物品类型</text>
            <view class="chips">
              <view
                v-for="item in itemTypes"
                :key="item.value"
                class="chip"
                :class="{ active: itemType === item.value }"
                @tap="itemType = item.value"
              >
                {{ item.label }}
              </view>
            </view>
          </view>

          <view class="field">
            <text class="field-label">物品重量（kg）</text>
            <input v-model="weightInput" class="field-input" type="digit" placeholder="0.1 - 20" />
            <text class="field-hint">5kg 内免费，5-10kg 加收，超过 10kg 每 5kg 加收</text>
          </view>

          <view class="field">
            <text class="field-label">备注（选填）</text>
            <textarea
              v-model="remark"
              class="field-textarea"
              :maxlength="100"
              placeholder="如：易碎品、放门口即可"
            />
            <text class="field-hint right">{{ remark.length }}/100</text>
          </view>
        </view>

        <view class="card">
          <text class="section-title">期望取件时间</text>
          <view class="chips">
            <view
              v-for="(item, index) in pickupOptions"
              :key="item.label"
              class="chip"
              :class="{ active: pickupIndex === index }"
              @tap="pickupIndex = index"
            >
              {{ item.label }}
            </view>
          </view>
        </view>

        <view class="card">
          <view class="field-header">
            <text class="section-title">费用预估</text>
            <text v-if="quoting" class="muted inline">试算中…</text>
          </view>

          <text v-if="quoteError" class="error-text">{{ quoteError }}</text>

          <view v-else-if="quote" class="fee-list">
            <view class="fee-row">
              <text>基础价（含 3 公里）</text>
              <text>¥{{ formatYuan(quote.pricing.basePriceCents) }}</text>
            </view>
            <view v-if="quote.pricing.mileageCents > 0" class="fee-row">
              <text>超里程 {{ extraKm }} 公里</text>
              <text>+¥{{ formatYuan(quote.pricing.mileageCents) }}</text>
            </view>
            <view v-if="quote.pricing.weightCents > 0" class="fee-row">
              <text>重量附加</text>
              <text>+¥{{ formatYuan(quote.pricing.weightCents) }}</text>
            </view>
            <view v-if="quote.pricing.nightApplied" class="fee-row">
              <text>夜间服务费</text>
              <text>+¥{{ formatYuan(quote.pricing.nightCents) }}</text>
            </view>
            <view class="fee-row coupon-row" @tap="openCouponSheet">
              <text>补偿券</text>
              <text :class="{ 'coupon-active': !!selectedCoupon }">
                {{
                  selectedCoupon
                    ? `-¥${formatYuan(quote.discountCents)}`
                    : coupons.length
                      ? `${coupons.length} 张可用`
                      : '暂无可用'
                }}
                <text v-if="coupons.length" class="link"> 选择</text>
              </text>
            </view>
            <view class="fee-row fee-total">
              <text>应付</text>
              <text>¥{{ formatYuan(quote.payableCents) }}</text>
            </view>
            <text class="fee-note">计费距离 {{ distanceKmLabel(quote.pricing.distanceM) }}（含道路系数）</text>
          </view>

          <text v-else class="muted">{{ quoteHint }}</text>
        </view>
      </template>
    </template>

    <view v-if="addresses.length > 0" class="bottom-bar">
      <view class="price-box">
        <text class="price-label">应付费用</text>
        <text class="price-value">{{ quote ? `¥${formatYuan(quote.payableCents)}` : '--' }}</text>
      </view>
      <view class="btn-primary submit-btn" :class="{ disabled: !canSubmit }" @tap="submit">
        {{ submitting ? '提交中…' : '提交订单' }}
      </view>
    </view>

    <view v-if="couponSheetOpen" class="sheet-mask" @tap="closeCouponSheet">
      <view class="sheet" @tap.stop>
        <view class="sheet-head">
          <text class="section-title">选择补偿券</text>
          <text class="link" @tap="closeCouponSheet">关闭</text>
        </view>
        <scroll-view scroll-y class="sheet-body">
          <view class="sheet-item" @tap="chooseCoupon(0)">
            <text>不使用补偿券</text>
            <text v-if="!selectedCouponId" class="coupon-check">已选</text>
          </view>
          <view
            v-for="coupon in coupons"
            :key="coupon.id"
            class="sheet-item"
            @tap="chooseCoupon(coupon.id)"
          >
            <view class="coupon-sheet-line">
              <text class="coupon-sheet-amount">¥{{ formatYuan(coupon.amountCents) }}</text>
              <text class="coupon-sheet-remark">{{ coupon.remark || '平台补偿' }}</text>
              <text v-if="selectedCouponId === coupon.id" class="coupon-check">已选</text>
            </view>
            <text class="coupon-sheet-expire">有效期至 {{ formatDateTime(coupon.expireAt) }}</text>
          </view>
        </scroll-view>
      </view>
    </view>

    <view v-if="sheetTarget" class="sheet-mask" @tap="closeSheet">
      <view class="sheet" @tap.stop>
        <view class="sheet-head">
          <text class="section-title">{{ sheetTarget === 'pickup' ? '选择取件地址' : '选择收件地址' }}</text>
          <text class="link" @tap="closeSheet">关闭</text>
        </view>
        <scroll-view scroll-y class="sheet-body">
          <view v-for="item in addresses" :key="item.id" class="sheet-item" @tap="chooseAddress(item)">
            <view class="addr-line">
              <text class="addr-name">{{ item.contactName }}</text>
              <text class="addr-phone">{{ item.contactPhone }}</text>
              <text v-if="item.isDefault" class="badge">默认</text>
            </view>
            <text class="addr-detail">{{ fullAddress(item) }}</text>
          </view>
        </scroll-view>
        <view class="btn-ghost sheet-add" @tap="goAddressEdit">新增地址</view>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { onShow } from '@dcloudio/uni-app';
import { AddressItem, listAddresses } from '@/api/address';
import { Coupon, listCoupons } from '@/api/coupon';
import { createOrder, quoteOrder, QuoteResult } from '@/api/order';
import { confirmMockPayment, createPayment } from '@/api/payment';
import { authState } from '@/store/auth';
import { toastError, toastSuccess } from '@/utils/feedback';
import { distanceKmLabel, formatDateTime, formatYuan } from '@/utils/order';
import { askMockPay, getPaymentKey } from '@/utils/pay';

const itemTypes = [
  { value: 'document', label: '文件' },
  { value: 'food', label: '餐饮' },
  { value: 'grocery', label: '商超小件' },
  { value: 'flower', label: '鲜花蛋糕' },
  { value: 'other', label: '其他' },
];

const pickupOptions = [
  { label: '立即取件', minutes: 5 },
  { label: '15 分钟内', minutes: 15 },
  { label: '30 分钟内', minutes: 30 },
];

const addresses = ref<AddressItem[]>([]);
const loading = ref(true);
const pickupId = ref(0);
const deliveryId = ref(0);
const itemType = ref('document');
const weightInput = ref('1');
const remark = ref('');
const pickupIndex = ref(0);

const quote = ref<QuoteResult | null>(null);
const quoteError = ref('');
const quoting = ref(false);
const submitting = ref(false);

const sheetTarget = ref<'pickup' | 'delivery' | ''>('');
const coupons = ref<Coupon[]>([]);
const selectedCouponId = ref(0);
const couponSheetOpen = ref(false);

let quoteTimer: ReturnType<typeof setTimeout> | null = null;

const selectedCoupon = computed(
  () => coupons.value.find((item) => item.id === selectedCouponId.value) || null,
);

const pickupAddress = computed(() => addresses.value.find((item) => item.id === pickupId.value) || null);
const deliveryAddress = computed(() => addresses.value.find((item) => item.id === deliveryId.value) || null);
const weightKg = computed(() => Number(weightInput.value));
const weightValid = computed(
  () => Number.isFinite(weightKg.value) && weightKg.value >= 0.1 && weightKg.value <= 20,
);

const canQuote = computed(
  () =>
    pickupId.value > 0 &&
    deliveryId.value > 0 &&
    pickupId.value !== deliveryId.value &&
    weightValid.value,
);

const extraKm = computed(() => Math.max(0, (quote.value?.pricing.billableKm || 1) - 3));

const quoteHint = computed(() => {
  if (!weightValid.value) return '请填写 0.1 - 20kg 的物品重量';
  if (!pickupId.value) return '请选择取件地址';
  if (!deliveryId.value) return '请选择收件地址';
  if (pickupId.value === deliveryId.value) return '取件地址与收件地址不能相同';
  return '选择取件与收件地址后自动试算';
});

const canSubmit = computed(() => canQuote.value && !!quote.value && !quoteError.value && !submitting.value);

onShow(() => {
  if (!authState.token || authState.user?.role !== 'user') {
    uni.reLaunch({ url: '/pages/index/index' });
    return;
  }
  void loadAddresses();
  void loadCoupons();
});

watch([pickupId, deliveryId, weightInput, pickupIndex, selectedCouponId], () => {
  scheduleQuote();
});

async function loadAddresses() {
  try {
    const list = await listAddresses();
    addresses.value = list;
    const ids = new Set(list.map((item) => item.id));

    if (!ids.has(pickupId.value)) {
      const preferred = list.find((item) => item.isDefault) || list[0];
      pickupId.value = preferred ? preferred.id : 0;
    }
    if (!ids.has(deliveryId.value) || deliveryId.value === pickupId.value) {
      const other = list.find((item) => item.id !== pickupId.value);
      deliveryId.value = other ? other.id : 0;
    }
    scheduleQuote();
  } catch (err) {
    toastError(err);
  } finally {
    loading.value = false;
  }
}

async function loadCoupons() {
  try {
    const result = await listCoupons('unused');
    coupons.value = result.list;
    if (selectedCouponId.value && !coupons.value.some((item) => item.id === selectedCouponId.value)) {
      selectedCouponId.value = 0;
    }
  } catch {
    coupons.value = [];
  }
}

function openCouponSheet() {
  if (coupons.value.length === 0) return;
  couponSheetOpen.value = true;
}

function closeCouponSheet() {
  couponSheetOpen.value = false;
}

function chooseCoupon(id: number) {
  selectedCouponId.value = id;
  couponSheetOpen.value = false;
}

function scheduleQuote() {
  if (quoteTimer) clearTimeout(quoteTimer);
  quoteTimer = setTimeout(() => {
    void runQuote();
  }, 350);
}

async function runQuote() {
  if (!canQuote.value) {
    quote.value = null;
    quoteError.value = '';
    return;
  }

  quoting.value = true;
  try {
    quote.value = await quoteOrder({
      pickupAddressId: pickupId.value,
      deliveryAddressId: deliveryId.value,
      weightKg: weightKg.value,
      pickupAt: buildPickupAt(),
      couponId: selectedCouponId.value || undefined,
    });
    quoteError.value = '';
  } catch (err) {
    quote.value = null;
    quoteError.value = err instanceof Error ? err.message : '计价失败，请稍后重试';
  } finally {
    quoting.value = false;
  }
}

function buildPickupAt(): string {
  const minutes = pickupOptions[pickupIndex.value]?.minutes ?? 5;
  return new Date(Date.now() + minutes * 60 * 1000).toISOString();
}

function fullAddress(item: AddressItem) {
  return `${item.region}${item.detail}${item.houseNo ? ` ${item.houseNo}` : ''}`;
}

function openSheet(target: 'pickup' | 'delivery') {
  sheetTarget.value = target;
}

function closeSheet() {
  sheetTarget.value = '';
}

function chooseAddress(item: AddressItem) {
  if (sheetTarget.value === 'pickup') pickupId.value = item.id;
  if (sheetTarget.value === 'delivery') deliveryId.value = item.id;
  closeSheet();
}

function goAddressEdit() {
  closeSheet();
  uni.navigateTo({ url: '/packages/user/pages/address/edit' });
}

async function submit() {
  if (submitting.value) return;
  if (!canSubmit.value) {
    toastError(new Error(quoteError.value || quoteHint.value));
    return;
  }

  submitting.value = true;
  let orderId = 0;
  try {
    const order = await createOrder({
      pickupAddressId: pickupId.value,
      deliveryAddressId: deliveryId.value,
      weightKg: weightKg.value,
      pickupAt: buildPickupAt(),
      itemType: itemType.value,
      remark: remark.value.trim() || null,
      couponId: selectedCouponId.value || undefined,
    });
    orderId = order.id;

    const payment = await createPayment(order.id, getPaymentKey(order.id));
    const paid = await askMockPay(order.totalCents);
    if (paid) {
      await confirmMockPayment(payment.paymentNo);
      toastSuccess('支付成功');
    }

    uni.redirectTo({ url: `/packages/user/pages/order/detail?id=${order.id}` });
  } catch (err) {
    toastError(err);
    if (orderId) {
      uni.redirectTo({ url: `/packages/user/pages/order/detail?id=${orderId}` });
    }
  } finally {
    submitting.value = false;
  }
}
</script>

<style scoped>
.create-page {
  padding-bottom: 200rpx;
}

.empty-card {
  text-align: center;
}

.empty-title {
  display: block;
  font-size: 30rpx;
  font-weight: 600;
}

.empty-btn {
  margin-top: 32rpx;
}

.field-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.link {
  color: #ff6a00;
  font-size: 26rpx;
}

.addr {
  margin-top: 16rpx;
}

.addr-line {
  display: flex;
  align-items: center;
  gap: 16rpx;
}

.addr-name {
  font-size: 30rpx;
  font-weight: 600;
}

.addr-phone {
  color: #4e5661;
  font-size: 26rpx;
}

.addr-detail {
  display: block;
  margin-top: 10rpx;
  color: #4e5661;
  font-size: 26rpx;
  line-height: 40rpx;
}

.addr-divider {
  margin: 28rpx 0;
}

.chips {
  display: flex;
  flex-wrap: wrap;
  gap: 16rpx;
  margin-top: 16rpx;
}

.chip {
  padding: 14rpx 28rpx;
  border-radius: 32rpx;
  border: 1rpx solid #e4e6eb;
  background: #ffffff;
  color: #4e5661;
  font-size: 26rpx;
}

.chip.active {
  border-color: #ff6a00;
  background: #fff1e6;
  color: #ff6a00;
  font-weight: 500;
}

.field-hint {
  display: block;
  margin-top: 12rpx;
  color: #8a9099;
  font-size: 24rpx;
}

.field-hint.right {
  text-align: right;
}

.inline {
  margin-top: 0;
}

.fee-row {
  display: flex;
  align-items: center;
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

.fee-note {
  display: block;
  margin-top: 12rpx;
  color: #8a9099;
  font-size: 24rpx;
}

.error-text {
  display: block;
  margin-top: 16rpx;
  color: #e5484d;
  font-size: 26rpx;
  line-height: 40rpx;
}

.bottom-bar {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  display: flex;
  align-items: center;
  gap: 24rpx;
  padding: 20rpx 32rpx calc(20rpx + env(safe-area-inset-bottom));
  background: #ffffff;
  box-shadow: 0 -6rpx 24rpx rgba(31, 35, 41, 0.06);
}

.price-box {
  display: flex;
  flex-direction: column;
}

.price-label {
  color: #8a9099;
  font-size: 22rpx;
}

.price-value {
  color: #ff6a00;
  font-size: 38rpx;
  font-weight: 600;
}

.submit-btn {
  flex: 1;
}

.sheet-mask {
  position: fixed;
  top: 0;
  right: 0;
  bottom: 0;
  left: 0;
  z-index: 20;
  display: flex;
  align-items: flex-end;
  background: rgba(31, 35, 41, 0.45);
}

.sheet {
  width: 100%;
  padding: 32rpx 32rpx calc(32rpx + env(safe-area-inset-bottom));
  border-radius: 28rpx 28rpx 0 0;
  background: #ffffff;
}

.sheet-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.sheet-body {
  max-height: 56vh;
  margin-top: 16rpx;
}

.sheet-item {
  padding: 24rpx 0;
  border-bottom: 1rpx solid #f0f1f3;
}

.sheet-add {
  margin-top: 24rpx;
}

.coupon-active {
  color: #ff6a00;
  font-weight: 600;
}

.link {
  color: #2f6bff;
  font-size: 24rpx;
}

.coupon-sheet-line {
  display: flex;
  align-items: center;
  gap: 16rpx;
}

.coupon-sheet-amount {
  color: #ff6a00;
  font-size: 32rpx;
  font-weight: 600;
}

.coupon-sheet-remark {
  flex: 1;
  color: #1f2329;
  font-size: 26rpx;
}

.coupon-check {
  color: #ff6a00;
  font-size: 24rpx;
}

.coupon-sheet-expire {
  display: block;
  margin-top: 8rpx;
  color: #8a9099;
  font-size: 22rpx;
}
</style>
