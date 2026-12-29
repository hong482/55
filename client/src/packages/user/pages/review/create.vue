<template>
  <view class="page">
    <view v-if="order" class="card">
      <text class="section-title">评价骑士</text>
      <text class="muted">
        {{ order.rider ? `${order.rider.name} · 已完成 ${order.rider.completedOrders} 单` : '本单骑士' }}
      </text>

      <view class="stars-row">
        <text
          v-for="n in 5"
          :key="n"
          class="star"
          :class="{ active: n <= rating }"
          @tap="rating = n"
        >
          ★
        </text>
      </view>
      <text class="rating-text">{{ ratingText }}</text>

      <view class="field">
        <text class="field-label">印象标签（可多选）</text>
        <view class="tag-list">
          <text
            v-for="tag in tags"
            :key="tag.key"
            class="tag"
            :class="{ selected: selectedTags.includes(tag.key) }"
            @tap="toggleTag(tag.key)"
          >
            {{ tag.label }}
          </text>
        </view>
      </view>

      <view class="field">
        <text class="field-label">文字评价（选填，50 字以内）</text>
        <textarea
          v-model="content"
          class="field-textarea"
          placeholder="说说本次配送体验"
          maxlength="50"
        />
        <text class="counter">{{ content.length }}/50</text>
      </view>

      <view class="btn-primary submit-btn" :class="{ disabled: submitting }" @tap="onSubmit">
        {{ submitting ? '提交中…' : '提交评价' }}
      </view>
    </view>

    <view v-else-if="!loading" class="empty">订单不可评价或已超过评价时限</view>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { onLoad } from '@dcloudio/uni-app';
import { getOrderDetail, OrderDetail } from '@/api/order';
import { submitReview } from '@/api/review';
import { toastError, toastSuccess } from '@/utils/feedback';

const TAGS = [
  { key: 'on_time', label: '准时送达' },
  { key: 'attitude', label: '态度很好' },
  { key: 'packaging', label: '包装完好' },
  { key: 'communication', label: '沟通顺畅' },
  { key: 'slow', label: '配送慢' },
  { key: 'bad_attitude', label: '态度差' },
];

const orderId = ref(0);
const order = ref<OrderDetail | null>(null);
const loading = ref(true);
const rating = ref(5);
const selectedTags = ref<string[]>([]);
const content = ref('');
const submitting = ref(false);
const tags = TAGS;

const ratingText = computed(() => {
  const map: Record<number, string> = {
    1: '非常不满意',
    2: '不满意',
    3: '一般',
    4: '满意',
    5: '非常满意',
  };
  return map[rating.value] || '';
});

onLoad((options) => {
  orderId.value = Number(options?.orderId || 0);
  void load();
});

async function load() {
  if (!orderId.value) {
    loading.value = false;
    return;
  }
  try {
    const detail = await getOrderDetail(orderId.value);
    order.value = detail.canReview ? detail : null;
  } catch (err) {
    toastError(err);
  } finally {
    loading.value = false;
  }
}

function toggleTag(key: string) {
  const index = selectedTags.value.indexOf(key);
  if (index >= 0) selectedTags.value.splice(index, 1);
  else selectedTags.value.push(key);
}

async function onSubmit() {
  if (!order.value || submitting.value) return;
  submitting.value = true;
  try {
    await submitReview({
      orderId: order.value.id,
      rating: rating.value,
      tags: selectedTags.value,
      content: content.value.trim() || null,
    });
    toastSuccess('评价已提交');
    setTimeout(() => uni.navigateBack(), 600);
  } catch (err) {
    toastError(err);
  } finally {
    submitting.value = false;
  }
}
</script>

<style scoped>
.stars-row {
  display: flex;
  justify-content: center;
  gap: 24rpx;
  margin: 40rpx 0 12rpx;
}

.star {
  color: #e4e6eb;
  font-size: 64rpx;
}

.star.active {
  color: #ff9f1c;
}

.rating-text {
  display: block;
  text-align: center;
  color: #8a9099;
  font-size: 24rpx;
}

.tag-list {
  display: flex;
  flex-wrap: wrap;
  gap: 16rpx;
}

.tag {
  padding: 12rpx 28rpx;
  border-radius: 32rpx;
  background: #f5f6f8;
  color: #4e5661;
  font-size: 26rpx;
}

.tag.selected {
  background: #fff1e6;
  color: #ff6a00;
  border: 1rpx solid #ffd2b3;
}

.counter {
  display: block;
  margin-top: 8rpx;
  text-align: right;
  color: #8a9099;
  font-size: 22rpx;
}

.submit-btn {
  margin-top: 40rpx;
}
</style>
