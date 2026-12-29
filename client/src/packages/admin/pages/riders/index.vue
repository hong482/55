<template>
  <view class="page">
    <view v-if="loading && list.length === 0" class="empty">加载中…</view>

    <view v-else-if="list.length === 0" class="empty">
      <text>暂无待审核认证</text>
      <text class="empty-sub">骑士提交实名认证后会出现在这里</text>
    </view>

    <view v-else>
      <view v-for="item in list" :key="item.id" class="card">
        <view class="cert-head">
          <text class="cert-name">{{ item.realName }}</text>
          <text class="badge">待审核</text>
        </view>

        <view class="info-row">
          <text class="info-label">手机号</text>
          <text class="info-value">{{ item.rider?.phone || '-' }}</text>
        </view>
        <view class="info-row">
          <text class="info-label">身份证号</text>
          <text class="info-value">{{ item.idCardNo }}</text>
        </view>
        <view class="info-row">
          <text class="info-label">服务区域</text>
          <text class="info-value">{{ item.serviceArea }}</text>
        </view>
        <view class="info-row">
          <text class="info-label">提交时间</text>
          <text class="info-value">{{ formatDateTime(item.createdAt) }}</text>
        </view>

        <view class="image-row">
          <image class="id-image" :src="fileUrl(item.idCardFront)" mode="aspectFill" @tap="preview(item.idCardFront)" />
          <image class="id-image" :src="fileUrl(item.idCardBack)" mode="aspectFill" @tap="preview(item.idCardBack)" />
        </view>

        <view class="action-row">
          <view class="btn-reject" @tap="onReject(item)">驳回</view>
          <view class="btn-approve" @tap="onApprove(item)">通过</view>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { onShow } from '@dcloudio/uni-app';
import { listPendingCertifications, PendingCertification, reviewCertification } from '@/api/admin';
import { fileUrl } from '@/api/upload';
import { authState } from '@/store/auth';
import { toastError, toastSuccess } from '@/utils/feedback';
import { formatDateTime } from '@/utils/order';

const list = ref<PendingCertification[]>([]);
const loading = ref(false);

onShow(() => {
  if (!authState.token || authState.user?.role !== 'admin') {
    uni.reLaunch({ url: '/pages/index/index' });
    return;
  }
  void load();
});

async function load() {
  loading.value = true;
  try {
    const res = await listPendingCertifications();
    list.value = res.list;
  } catch (err) {
    toastError(err);
  } finally {
    loading.value = false;
  }
}

function preview(url: string) {
  uni.previewImage({ urls: [fileUrl(url)], current: fileUrl(url) });
}

function onApprove(item: PendingCertification) {
  uni.showModal({
    title: '审核通过',
    content: `确认通过「${item.realName}」的骑士实名认证？`,
    success: async (res) => {
      if (!res.confirm) return;
      try {
        await reviewCertification(item.id, true);
        toastSuccess('已通过');
        await load();
      } catch (err) {
        toastError(err);
      }
    },
  });
}

function onReject(item: PendingCertification) {
  uni.showModal({
    title: '驳回认证',
    editable: true,
    placeholderText: '请填写驳回原因',
    success: async (res) => {
      if (!res.confirm) return;
      const reason = ((res as unknown as { content?: string }).content || '').trim();
      if (!reason) {
        toastError(new Error('请填写驳回原因'));
        return;
      }
      try {
        await reviewCertification(item.id, false, reason);
        toastSuccess('已驳回');
        await load();
      } catch (err) {
        toastError(err);
      }
    },
  });
}
</script>

<style scoped>
.cert-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.cert-name {
  color: #1f2329;
  font-size: 32rpx;
  font-weight: 600;
}

.info-row {
  display: flex;
  justify-content: space-between;
  margin-top: 16rpx;
}

.info-label {
  color: #8a9099;
  font-size: 24rpx;
}

.info-value {
  color: #1f2329;
  font-size: 24rpx;
}

.image-row {
  display: flex;
  gap: 20rpx;
  margin-top: 24rpx;
}

.id-image {
  flex: 1;
  height: 200rpx;
  border-radius: 16rpx;
  background: #f5f6f8;
}

.action-row {
  display: flex;
  gap: 20rpx;
  margin-top: 28rpx;
}

.btn-reject,
.btn-approve {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  height: 80rpx;
  border-radius: 40rpx;
  font-size: 28rpx;
}

.btn-reject {
  border: 1rpx solid #e5484d;
  color: #e5484d;
}

.btn-approve {
  background: #ff6a00;
  color: #ffffff;
  font-weight: 500;
}

.empty-sub {
  display: block;
  margin-top: 12rpx;
  font-size: 24rpx;
}
</style>
