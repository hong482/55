<template>
  <view class="page">
    <view v-if="loading" class="empty">加载中…</view>

    <template v-else>
      <view v-if="active" class="card">
        <view class="section-head">
          <text class="section-title">当前生效版本</text>
          <text class="version-tag">v{{ active.versionNo }}</text>
        </view>
        <view class="param-grid">
          <view class="param"><text class="muted">基础价</text><text>¥{{ formatYuan(active.basePriceCents) }}</text></view>
          <view class="param"><text class="muted">基础里程</text><text>{{ (active.baseDistanceM / 1000).toFixed(1) }} km</text></view>
          <view class="param"><text class="muted">里程单价</text><text>¥{{ formatYuan(active.perKmCents) }}/km</text></view>
          <view class="param"><text class="muted">道路系数</text><text>{{ active.roadFactor.toFixed(2) }}</text></view>
          <view class="param"><text class="muted">夜间费</text><text>¥{{ formatYuan(active.nightFeeCents) }}</text></view>
          <view class="param"><text class="muted">夜间时段</text><text>{{ active.nightStart }}–{{ active.nightEnd }}</text></view>
          <view class="param"><text class="muted">单笔上限</text><text>¥{{ formatYuan(active.maxAmountCents) }}</text></view>
          <view class="param"><text class="muted">服务半径</text><text>{{ (active.serviceRadiusM / 1000).toFixed(1) }} km</text></view>
          <view class="param"><text class="muted">抢单半径</text><text>{{ (active.grabRadiusM / 1000).toFixed(1) }} km</text></view>
          <view class="param"><text class="muted">平台费率</text><text>{{ (active.platformFeeRate * 100).toFixed(1) }}%</text></view>
          <view class="param"><text class="muted">最低评分</text><text>{{ active.minRating.toFixed(1) }}</text></view>
        </view>
        <text v-if="active.changeReason" class="muted active-reason">变更原因：{{ active.changeReason }}</text>
      </view>

      <view class="card">
        <view class="section-head">
          <text class="section-title">新建生效版本</text>
          <text class="link" @tap="toggleForm">{{ formOpen ? '收起' : '展开' }}</text>
        </view>
        <text class="muted form-tip">保存后立即生效，历史版本只读保留。</text>

        <template v-if="formOpen">
          <view class="form-grid">
            <view class="field">
              <text class="field-label">基础价（元）</text>
              <input v-model="form.basePrice" class="field-input" type="digit" />
            </view>
            <view class="field">
              <text class="field-label">基础里程（km）</text>
              <input v-model="form.baseDistanceKm" class="field-input" type="digit" />
            </view>
            <view class="field">
              <text class="field-label">里程单价（元/km）</text>
              <input v-model="form.perKm" class="field-input" type="digit" />
            </view>
            <view class="field">
              <text class="field-label">道路系数</text>
              <input v-model="form.roadFactor" class="field-input" type="digit" />
            </view>
            <view class="field">
              <text class="field-label">≤5kg 附加（元）</text>
              <input v-model="form.weight5" class="field-input" type="digit" />
            </view>
            <view class="field">
              <text class="field-label">≤10kg 附加（元）</text>
              <input v-model="form.weight10" class="field-input" type="digit" />
            </view>
            <view class="field">
              <text class="field-label">超重起点（kg）</text>
              <input v-model="form.overKg" class="field-input" type="number" />
            </view>
            <view class="field">
              <text class="field-label">超重步长（kg）</text>
              <input v-model="form.stepKg" class="field-input" type="number" />
            </view>
            <view class="field">
              <text class="field-label">每步加价（元）</text>
              <input v-model="form.stepFee" class="field-input" type="digit" />
            </view>
            <view class="field">
              <text class="field-label">夜间服务费（元）</text>
              <input v-model="form.nightFee" class="field-input" type="digit" />
            </view>
            <view class="field">
              <text class="field-label">夜间开始</text>
              <picker mode="time" :value="form.nightStart" @change="onNightStart">
                <view class="field-input">{{ form.nightStart }}</view>
              </picker>
            </view>
            <view class="field">
              <text class="field-label">夜间结束</text>
              <picker mode="time" :value="form.nightEnd" @change="onNightEnd">
                <view class="field-input">{{ form.nightEnd }}</view>
              </picker>
            </view>
            <view class="field">
              <text class="field-label">单笔上限（元）</text>
              <input v-model="form.maxAmount" class="field-input" type="digit" />
            </view>
            <view class="field">
              <text class="field-label">服务半径（km）</text>
              <input v-model="form.serviceRadiusKm" class="field-input" type="digit" />
            </view>
            <view class="field">
              <text class="field-label">抢单半径（km）</text>
              <input v-model="form.grabRadiusKm" class="field-input" type="digit" />
            </view>
            <view class="field">
              <text class="field-label">平台费率（%）</text>
              <input v-model="form.platformFeeRate" class="field-input" type="digit" />
            </view>
            <view class="field">
              <text class="field-label">最低评分</text>
              <input v-model="form.minRating" class="field-input" type="digit" />
            </view>
          </view>

          <text class="field-label reason-label">变更原因（必填，10–200 字）</text>
          <textarea
            v-model="form.changeReason"
            class="textarea"
            maxlength="200"
            placeholder="说明本次调价原因，便于审计追溯"
          />

          <view class="btn-primary" :class="{ disabled: saving }" @tap="save">
            {{ saving ? '保存中…' : '保存并生效' }}
          </view>
        </template>
      </view>

      <view class="card">
        <text class="section-title">历史版本</text>
        <view v-for="item in history" :key="item.id" class="history-item">
          <view class="history-head">
            <text class="history-version">v{{ item.versionNo }}</text>
            <text v-if="item.isActive" class="version-tag">生效中</text>
            <text class="history-time">{{ formatDateTime(item.createdAt) }}</text>
          </view>
          <text class="muted">
            基础 ¥{{ formatYuan(item.basePriceCents) }} · {{ (item.baseDistanceM / 1000).toFixed(1) }}km ·
            ¥{{ formatYuan(item.perKmCents) }}/km · 最低于 {{ item.minRating.toFixed(1) }} 分
          </text>
          <text v-if="item.changeReason" class="history-reason">{{ item.changeReason }}</text>
        </view>
      </view>
    </template>
  </view>
</template>

<script setup lang="ts">
import { reactive, ref } from 'vue';
import { onShow } from '@dcloudio/uni-app';
import { createPricingVersion, listPricingConfigs, PricingVersion } from '@/api/admin';
import { authState } from '@/store/auth';
import { toastError, toastSuccess } from '@/utils/feedback';
import { formatDateTime, formatYuan } from '@/utils/order';

const loading = ref(true);
const saving = ref(false);
const formOpen = ref(false);
const active = ref<PricingVersion | null>(null);
const history = ref<PricingVersion[]>([]);

const form = reactive({
  basePrice: '',
  baseDistanceKm: '',
  perKm: '',
  roadFactor: '',
  weight5: '',
  weight10: '',
  overKg: '',
  stepKg: '',
  stepFee: '',
  nightFee: '',
  nightStart: '22:00',
  nightEnd: '06:00',
  maxAmount: '',
  serviceRadiusKm: '',
  grabRadiusKm: '',
  platformFeeRate: '',
  minRating: '',
  changeReason: '',
});

onShow(() => {
  if (!authState.token || authState.user?.role !== 'admin') {
    uni.reLaunch({ url: '/pages/index/index' });
    return;
  }
  void load();
});

function yuan(cents: number) {
  return (cents / 100).toFixed(2);
}

function cents(value: string) {
  return Math.round(Number(value) * 100);
}

async function load() {
  loading.value = true;
  try {
    const result = await listPricingConfigs();
    history.value = result.list;
    active.value = result.active || result.list.find((item) => item.isActive) || null;
    if (active.value) fillForm(active.value);
  } catch (err) {
    toastError(err);
  } finally {
    loading.value = false;
  }
}

function fillForm(config: PricingVersion) {
  const rule5 = config.weightRules.find((rule) => rule.maxKg === 5);
  const rule10 = config.weightRules.find((rule) => rule.maxKg === 10);
  const over = config.weightRules.find((rule) => rule.overKg !== undefined);

  form.basePrice = yuan(config.basePriceCents);
  form.baseDistanceKm = (config.baseDistanceM / 1000).toFixed(1);
  form.perKm = yuan(config.perKmCents);
  form.roadFactor = config.roadFactor.toFixed(2);
  form.weight5 = yuan(rule5?.feeCents || 0);
  form.weight10 = yuan(rule10?.feeCents || 0);
  form.overKg = String(over?.overKg ?? 10);
  form.stepKg = String(over?.stepKg ?? 5);
  form.stepFee = yuan(over?.stepFeeCents || 0);
  form.nightFee = yuan(config.nightFeeCents);
  form.nightStart = config.nightStart;
  form.nightEnd = config.nightEnd;
  form.maxAmount = yuan(config.maxAmountCents);
  form.serviceRadiusKm = (config.serviceRadiusM / 1000).toFixed(1);
  form.grabRadiusKm = (config.grabRadiusM / 1000).toFixed(1);
  form.platformFeeRate = (config.platformFeeRate * 100).toFixed(1);
  form.minRating = config.minRating.toFixed(1);
  form.changeReason = '';
}

function toggleForm() {
  formOpen.value = !formOpen.value;
}

function onNightStart(event: { detail: { value: string } }) {
  form.nightStart = event.detail.value;
}

function onNightEnd(event: { detail: { value: string } }) {
  form.nightEnd = event.detail.value;
}

function save() {
  if (!active.value || saving.value) return;

  const reason = form.changeReason.trim();
  if (reason.length < 10 || reason.length > 200) {
    toastError(new Error('变更原因需为 10–200 字'));
    return;
  }

  const payload = {
    cityCode: active.value.cityCode,
    basePriceCents: cents(form.basePrice),
    baseDistanceM: Math.round(Number(form.baseDistanceKm) * 1000),
    perKmCents: cents(form.perKm),
    roadFactor: Number(form.roadFactor),
    weightRules: [
      { maxKg: 5, feeCents: cents(form.weight5) },
      { maxKg: 10, feeCents: cents(form.weight10) },
      {
        overKg: Number(form.overKg),
        stepKg: Number(form.stepKg),
        stepFeeCents: cents(form.stepFee),
      },
    ],
    nightFeeCents: cents(form.nightFee),
    nightStart: form.nightStart,
    nightEnd: form.nightEnd,
    maxAmountCents: cents(form.maxAmount),
    serviceRadiusM: Math.round(Number(form.serviceRadiusKm) * 1000),
    grabRadiusM: Math.round(Number(form.grabRadiusKm) * 1000),
    platformFeeRate: Number(form.platformFeeRate) / 100,
    minRating: Number(form.minRating),
    changeReason: reason,
  };

  uni.showModal({
    title: '确认生效',
    content: `新版本将立即影响新订单计价，确认保存吗？`,
    confirmColor: '#ff6a00',
    success: async (res) => {
      if (!res.confirm) return;
      saving.value = true;
      try {
        await createPricingVersion(payload);
        toastSuccess('新版本已生效');
        formOpen.value = false;
        await load();
      } catch (err) {
        toastError(err);
      } finally {
        saving.value = false;
      }
    },
  });
}
</script>

<style scoped>
.section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.section-head .section-title {
  margin-bottom: 0;
}

.version-tag {
  padding: 4rpx 16rpx;
  border-radius: 20rpx;
  background: #fff1e6;
  color: #ff6a00;
  font-size: 22rpx;
}

.param-grid {
  display: flex;
  flex-wrap: wrap;
  margin-top: 20rpx;
}

.param {
  width: 50%;
  display: flex;
  flex-direction: column;
  gap: 6rpx;
  padding: 12rpx 0;
  font-size: 26rpx;
  color: #1f2329;
}

.active-reason {
  display: block;
  margin-top: 12rpx;
}

.form-tip {
  display: block;
  margin-top: 8rpx;
}

.link {
  color: #2f6bff;
  font-size: 26rpx;
}

.form-grid {
  display: flex;
  flex-wrap: wrap;
  margin-top: 16rpx;
}

.field {
  width: 50%;
  box-sizing: border-box;
  padding: 10rpx 8rpx;
}

.field-label {
  display: block;
  color: #8a9099;
  font-size: 22rpx;
  margin-bottom: 8rpx;
}

.field-input {
  height: 68rpx;
  line-height: 68rpx;
  padding: 0 18rpx;
  border-radius: 12rpx;
  background: #f5f6f8;
  color: #1f2329;
  font-size: 26rpx;
}

.reason-label {
  margin-top: 16rpx;
}

.textarea {
  width: 100%;
  box-sizing: border-box;
  height: 140rpx;
  margin-top: 8rpx;
  padding: 18rpx;
  border-radius: 12rpx;
  background: #f5f6f8;
  font-size: 26rpx;
}

.history-item {
  padding: 20rpx 0;
  border-bottom: 1rpx solid #f0f1f3;
}

.history-head {
  display: flex;
  align-items: center;
  gap: 16rpx;
  margin-bottom: 8rpx;
}

.history-version {
  font-size: 28rpx;
  font-weight: 600;
  color: #1f2329;
}

.history-time {
  margin-left: auto;
  color: #8a9099;
  font-size: 22rpx;
}

.history-reason {
  display: block;
  margin-top: 8rpx;
  color: #4e5661;
  font-size: 24rpx;
}
</style>
