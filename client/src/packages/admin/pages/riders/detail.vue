<template>
  <view class="page">
    <view v-if="loading" class="empty">加载中…</view>
    <view v-else-if="!rider" class="empty">骑士不存在</view>

    <template v-else>
      <view class="card">
        <view class="head">
          <text class="name">{{ rider.realName }}</text>
          <text class="tag" :class="rider.certStatus">{{ certText[rider.certStatus] || rider.certStatus }}</text>
          <text v-if="isBanned" class="tag banned">封禁中</text>
        </view>
        <view class="info-row"><text class="info-label">手机号</text><text class="info-value">{{ rider.phone }}</text></view>
        <view class="info-row">
          <text class="info-label">评分</text>
          <text class="info-value">{{ rider.rating.toFixed(1) }}（{{ rider.ratingCount }} 条）</text>
        </view>
        <view class="info-row"><text class="info-label">完成 / 进行中</text><text class="info-value">{{ rider.completedOrders }} / {{ rider.activeOrders }} 单</text></view>
        <view class="info-row"><text class="info-label">接单开关</text><text class="info-value">{{ rider.acceptEnabled ? '已开启' : '已关闭' }}</text></view>
        <view class="info-row"><text class="info-label">违规次数</text><text class="info-value warn">{{ rider.violationCount }}</text></view>
        <view v-if="isBanned" class="info-row">
          <text class="info-label">封禁至</text>
          <text class="info-value warn">{{ formatDateTime(rider.bannedUntil) }}</text>
        </view>
      </view>

      <view class="card">
        <text class="section-title">收益汇总</text>
        <view class="income-grid">
          <view class="income-item"><text class="income-num">¥{{ formatYuan(rider.incomeSummary.settledCents) }}</text><text class="muted">已结算</text></view>
          <view class="income-item"><text class="income-num">¥{{ formatYuan(rider.incomeSummary.frozenCents) }}</text><text class="muted">冻结</text></view>
          <view class="income-item"><text class="income-num">¥{{ formatYuan(rider.incomeSummary.revokedCents) }}</text><text class="muted">已冲正</text></view>
          <view class="income-item"><text class="income-num warn">-¥{{ formatYuan(rider.incomeSummary.penaltyCents) }}</text><text class="muted">处罚扣款</text></view>
          <view class="income-item"><text class="income-num">¥{{ formatYuan(rider.incomeSummary.netCents) }}</text><text class="muted">净收益</text></view>
        </view>
      </view>

      <view class="card">
        <text class="section-title">处罚操作</text>
        <view class="action-tabs">
          <text
            v-for="item in actions"
            :key="item.key"
            class="action-tab"
            :class="{ active: action === item.key }"
            @tap="action = item.key"
          >
            {{ item.label }}
          </text>
        </view>
        <view v-if="action === 'ban'" class="field">
          <text class="field-label">封禁天数（1–30）</text>
          <input v-model="days" class="field-input" type="number" />
        </view>
        <view v-if="action === 'deduct'" class="field">
          <text class="field-label">扣款金额（元，从已结算收益中扣）</text>
          <input v-model="amount" class="field-input" type="digit" placeholder="请输入扣款金额" />
          <text class="muted">当前可扣 ¥{{ formatYuan(rider.incomeSummary.netCents) }}</text>
        </view>
        <textarea
          v-model="reason"
          class="textarea"
          maxlength="200"
          placeholder="请填写处罚原因（5–200 字）"
        />
        <view class="btn-primary" :class="{ disabled: saving }" @tap="submitPenalty">
          {{ saving ? '提交中…' : '提交处罚' }}
        </view>
      </view>

      <view class="card">
        <text class="section-title">违规记录</text>
        <view v-if="rider.violations.length === 0" class="muted">暂无违规记录</view>
        <view v-for="item in rider.violations" :key="item.id" class="record-item">
          <view class="record-head">
            <text class="record-action" :class="item.action">{{ actionText[item.action] || item.action }}</text>
            <text class="record-time">{{ formatDateTime(item.createdAt) }}</text>
          </view>
          <text class="record-desc">{{ item.description }}</text>
          <text v-if="item.expireAt" class="muted">到期 {{ formatDateTime(item.expireAt) }}</text>
        </view>
      </view>

      <view class="card">
        <text class="section-title">认证记录</text>
        <view v-if="rider.certifications.length === 0" class="muted">暂无认证记录</view>
        <view v-for="item in rider.certifications" :key="item.id" class="record-item">
          <view class="record-head">
            <text class="record-action">{{ certText[item.status] || item.status }}</text>
            <text class="record-time">{{ formatDateTime(item.createdAt) }}</text>
          </view>
          <text class="record-desc">{{ item.serviceArea }}</text>
          <text v-if="item.rejectReason" class="muted">驳回原因：{{ item.rejectReason }}</text>
        </view>
      </view>

      <view class="card">
        <text class="section-title">最近订单</text>
        <view v-if="rider.recentOrders.length === 0" class="muted">暂无订单</view>
        <view v-for="item in rider.recentOrders" :key="item.id" class="record-item">
          <view class="record-head">
            <text class="record-desc">{{ item.orderNo }}</text>
            <text class="record-time">{{ formatDateTime(item.createdAt) }}</text>
          </view>
          <text class="muted">
            {{ ORDER_STATUS_TEXT[item.status] || item.status }} · 订单 ¥{{ formatYuan(item.totalCents) }} ·
            骑士收入 ¥{{ formatYuan(item.riderIncomeCents) }}
          </text>
        </view>
      </view>
    </template>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { onLoad, onShow } from '@dcloudio/uni-app';
import { AdminRiderDetail, getAdminRider, penalizeRider } from '@/api/admin';
import { authState } from '@/store/auth';
import { toastError, toastSuccess } from '@/utils/feedback';
import { formatDateTime, formatYuan, ORDER_STATUS_TEXT } from '@/utils/order';

type PenaltyAction = 'warning' | 'ban' | 'unban' | 'deduct';

const actions: { key: PenaltyAction; label: string }[] = [
  { key: 'warning', label: '警告' },
  { key: 'deduct', label: '扣款' },
  { key: 'ban', label: '封禁' },
  { key: 'unban', label: '解封' },
];

const certText: Record<string, string> = {
  pending: '待审核',
  approved: '已认证',
  rejected: '已驳回',
};

const actionText: Record<string, string> = {
  record: '自动记录',
  warning: '警告',
  deduct: '扣款',
  ban: '封禁',
  unban: '解封',
};

const riderId = ref(0);
const rider = ref<AdminRiderDetail | null>(null);
const loading = ref(true);
const saving = ref(false);
const action = ref<PenaltyAction>('warning');
const days = ref('3');
const amount = ref('');
const reason = ref('');

const isBanned = computed(
  () => !!rider.value?.bannedUntil && new Date(rider.value.bannedUntil).getTime() > Date.now(),
);

onLoad((options) => {
  riderId.value = Number(options?.id || 0);
});

onShow(() => {
  if (!authState.token || authState.user?.role !== 'admin') {
    uni.reLaunch({ url: '/pages/index/index' });
    return;
  }
  void load();
});

async function load() {
  if (!riderId.value) {
    loading.value = false;
    return;
  }
  loading.value = true;
  try {
    rider.value = await getAdminRider(riderId.value);
  } catch (err) {
    rider.value = null;
    toastError(err);
  } finally {
    loading.value = false;
  }
}

function submitPenalty() {
  if (saving.value) return;
  const text = reason.value.trim();
  if (text.length < 5) {
    toastError(new Error('请填写至少 5 个字的处罚原因'));
    return;
  }
  const payload: {
    action: PenaltyAction;
    reason: string;
    days?: number;
    amountCents?: number;
  } = {
    action: action.value,
    reason: text,
  };
  if (action.value === 'ban') {
    payload.days = Number(days.value);
  }
  if (action.value === 'deduct') {
    const yuan = Number(amount.value);
    if (!Number.isFinite(yuan) || yuan <= 0) {
      toastError(new Error('请输入正确的扣款金额'));
      return;
    }
    payload.amountCents = Math.round(yuan * 100);
  }

  const label =
    action.value === 'deduct'
      ? `扣款 ¥${((payload.amountCents || 0) / 100).toFixed(2)}`
      : actions.find((item) => item.key === action.value)?.label;

  uni.showModal({
    title: '确认处罚',
    content: `确认对「${rider.value?.realName || ''}」执行${label}？扣款将从该骑士的订单收益中扣除。`,
    confirmColor: '#e5484d',
    success: async (res) => {
      if (!res.confirm) return;
      saving.value = true;
      try {
        await penalizeRider(riderId.value, payload);
        toastSuccess('处罚已记录');
        reason.value = '';
        if (action.value === 'deduct') amount.value = '';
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
.head {
  display: flex;
  align-items: center;
  gap: 12rpx;
}

.name {
  color: #1f2329;
  font-size: 34rpx;
  font-weight: 600;
}

.tag {
  padding: 4rpx 14rpx;
  border-radius: 18rpx;
  background: #f5f6f8;
  color: #6b7280;
  font-size: 20rpx;
}

.tag.approved {
  background: #e8f7ee;
  color: #2f9e5f;
}

.tag.pending {
  background: #fff6e5;
  color: #d48806;
}

.tag.banned {
  background: #fdecec;
  color: #e5484d;
}

.info-row {
  display: flex;
  justify-content: space-between;
  margin-top: 14rpx;
}

.info-label {
  color: #8a9099;
  font-size: 24rpx;
}

.info-value {
  color: #1f2329;
  font-size: 24rpx;
}

.info-value.warn {
  color: #e5484d;
}

.income-grid {
  display: flex;
  margin-top: 20rpx;
}

.income-item {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8rpx;
}

.income-num {
  color: #1f2329;
  font-size: 30rpx;
  font-weight: 600;
}

.action-tabs {
  display: flex;
  gap: 16rpx;
  margin: 20rpx 0;
}

.action-tab {
  flex: 1;
  padding: 16rpx 0;
  text-align: center;
  border-radius: 12rpx;
  background: #f5f6f8;
  color: #4e5661;
  font-size: 26rpx;
}

.action-tab.active {
  background: #fff1e6;
  color: #ff6a00;
  font-weight: 600;
}

.field {
  margin-bottom: 16rpx;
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
  font-size: 26rpx;
}

.textarea {
  width: 100%;
  box-sizing: border-box;
  height: 140rpx;
  padding: 18rpx;
  border-radius: 12rpx;
  background: #f5f6f8;
  font-size: 26rpx;
}

.record-item {
  padding: 18rpx 0;
  border-bottom: 1rpx solid #f0f1f3;
}

.record-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.record-action {
  color: #4e5661;
  font-size: 24rpx;
  font-weight: 500;
}

.record-action.ban {
  color: #e5484d;
}

.record-action.deduct {
  color: #e5484d;
}

.record-action.warning {
  color: #d48806;
}

.record-action.unban {
  color: #2f9e5f;
}

.record-time {
  color: #8a9099;
  font-size: 22rpx;
}

.record-desc {
  display: block;
  margin-top: 8rpx;
  color: #1f2329;
  font-size: 24rpx;
}
</style>
