<template>
  <view class="page">
    <view v-if="order" class="card">
      <text class="section-title">发起申诉</text>
      <text class="muted">订单 {{ order.orderNo }}，客服会在 24 小时内响应并跟进处理。</text>

      <view class="field">
        <text class="field-label">问题类型</text>
        <view class="type-list">
          <text
            v-for="item in appealTypes"
            :key="item.key"
            class="type-item"
            :class="{ selected: type === item.key }"
            @tap="type = item.key"
          >
            {{ item.label }}
          </text>
        </view>
      </view>

      <view class="field">
        <text class="field-label">问题描述（10–500 字）</text>
        <textarea
          v-model="description"
          class="field-textarea"
          placeholder="请描述具体情况，便于客服核实"
          maxlength="500"
        />
        <text class="counter">{{ description.length }}/500</text>
      </view>

      <view class="field">
        <text class="field-label">凭证图片（最多 3 张）</text>
        <view class="image-row">
          <view v-for="(img, index) in images" :key="img" class="image-box">
            <image class="image" :src="fileUrl(img)" mode="aspectFill" />
            <text class="image-remove" @tap="removeImage(index)">×</text>
          </view>
          <view v-if="images.length < 3" class="image-box add-box" @tap="chooseImage">
            <text class="image-tip">{{ uploading ? '上传中…' : '+ 添加' }}</text>
          </view>
        </view>
      </view>

      <view class="btn-primary submit-btn" :class="{ disabled: submitting }" @tap="onSubmit">
        {{ submitting ? '提交中…' : '提交申诉' }}
      </view>
    </view>

    <view v-else-if="!loading" class="empty">当前订单不可申诉</view>
  </view>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { onLoad } from '@dcloudio/uni-app';
import { createAppeal, getOrderDetail, OrderDetail } from '@/api/order';
import { fileUrl, uploadImage } from '@/api/upload';
import { toastError, toastSuccess } from '@/utils/feedback';

const APPEAL_TYPES = [
  { key: 'not_received', label: '未收到物品' },
  { key: 'damaged', label: '物品损坏' },
  { key: 'mismatch', label: '物品不符' },
  { key: 'attitude', label: '服务态度' },
  { key: 'other', label: '其他问题' },
];

const orderId = ref(0);
const order = ref<OrderDetail | null>(null);
const loading = ref(true);
const type = ref('not_received');
const description = ref('');
const images = ref<string[]>([]);
const uploading = ref(false);
const submitting = ref(false);
const appealTypes = APPEAL_TYPES;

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
    order.value = detail.canAppeal ? detail : null;
  } catch (err) {
    toastError(err);
  } finally {
    loading.value = false;
  }
}

function chooseImage() {
  if (uploading.value || images.value.length >= 3) return;
  uni.chooseImage({
    count: 3 - images.value.length,
    sizeType: ['compressed'],
    sourceType: ['camera', 'album'],
    success: async (res) => {
      uploading.value = true;
      try {
        for (const path of res.tempFilePaths) {
          const url = await uploadImage(path);
          images.value.push(url);
        }
      } catch (err) {
        toastError(err);
      } finally {
        uploading.value = false;
      }
    },
  });
}

function removeImage(index: number) {
  images.value.splice(index, 1);
}

async function onSubmit() {
  if (!order.value || submitting.value) return;

  if (description.value.trim().length < 10) {
    toastError(new Error('请至少描述 10 个字'));
    return;
  }

  submitting.value = true;
  try {
    await createAppeal(order.value.id, {
      type: type.value,
      description: description.value.trim(),
      images: images.value,
    });
    toastSuccess('申诉已提交，客服将尽快处理');
    setTimeout(() => uni.navigateBack(), 600);
  } catch (err) {
    toastError(err);
  } finally {
    submitting.value = false;
  }
}
</script>

<style scoped>
.type-list {
  display: flex;
  flex-wrap: wrap;
  gap: 16rpx;
}

.type-item {
  padding: 12rpx 28rpx;
  border-radius: 32rpx;
  background: #f5f6f8;
  color: #4e5661;
  font-size: 26rpx;
}

.type-item.selected {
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

.image-row {
  display: flex;
  gap: 16rpx;
}

.image-box {
  position: relative;
  width: 180rpx;
  height: 180rpx;
  border-radius: 16rpx;
  overflow: hidden;
  background: #f5f6f8;
  display: flex;
  align-items: center;
  justify-content: center;
}

.image {
  width: 100%;
  height: 100%;
}

.image-tip {
  color: #8a9099;
  font-size: 24rpx;
}

.image-remove {
  position: absolute;
  top: 4rpx;
  right: 8rpx;
  width: 36rpx;
  height: 36rpx;
  line-height: 34rpx;
  text-align: center;
  border-radius: 50%;
  background: rgba(0, 0, 0, 0.5);
  color: #ffffff;
  font-size: 26rpx;
}

.add-box {
  border: 1rpx dashed #d5d8dd;
}

.submit-btn {
  margin-top: 40rpx;
}
</style>
