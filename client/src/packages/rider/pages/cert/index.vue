<template>
  <view class="page">
    <view v-if="profile" class="card status-card">
      <text class="section-title">认证状态</text>
      <text class="muted">{{ statusText }}</text>
      <view v-if="profile.certStatus === 'approved'" class="badge badge-ok">已通过</view>
      <view v-else-if="profile.certStatus === 'pending'" class="badge">审核中</view>
      <view v-else-if="profile.certStatus === 'rejected'" class="badge badge-danger">已驳回</view>
      <view v-else class="badge badge-gray">未提交</view>
    </view>

    <view v-if="canSubmit" class="card">
      <text class="section-title">提交实名资料</text>
      <text class="muted">资料仅用于身份核验，身份证号将脱敏保存。</text>

      <view class="field">
        <text class="field-label">真实姓名</text>
        <input v-model="form.realName" class="field-input" placeholder="请输入真实姓名" maxlength="32" />
      </view>

      <view class="field">
        <text class="field-label">手机号</text>
        <input v-model="form.phone" class="field-input" type="number" placeholder="请输入手机号" maxlength="11" />
      </view>

      <view class="field">
        <text class="field-label">身份证号</text>
        <input v-model="form.idCardNo" class="field-input" placeholder="请输入 18 位身份证号" maxlength="18" />
      </view>

      <view class="field">
        <text class="field-label">常用服务区域</text>
        <input v-model="form.serviceArea" class="field-input" placeholder="如：高新区大学城" maxlength="64" />
      </view>

      <view class="field">
        <text class="field-label">身份证照片</text>
        <view class="image-row">
          <view class="image-box" @tap="chooseImage('front')">
            <image v-if="form.idCardFront" class="image" :src="fileUrl(form.idCardFront)" mode="aspectFill" />
            <text v-else class="image-tip">{{ uploading === 'front' ? '上传中…' : '身份证正面' }}</text>
          </view>
          <view class="image-box" @tap="chooseImage('back')">
            <image v-if="form.idCardBack" class="image" :src="fileUrl(form.idCardBack)" mode="aspectFill" />
            <text v-else class="image-tip">{{ uploading === 'back' ? '上传中…' : '身份证反面' }}</text>
          </view>
        </view>
      </view>

      <view class="btn-primary submit-btn" :class="{ disabled: submitting }" @tap="onSubmit">
        {{ submitting ? '提交中…' : '提交认证' }}
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, reactive, ref } from 'vue';
import { onShow } from '@dcloudio/uni-app';
import { getRiderProfile, submitCertification, RiderProfile } from '@/api/rider';
import { fileUrl, uploadImage } from '@/api/upload';
import { authState } from '@/store/auth';
import { toastError, toastSuccess } from '@/utils/feedback';

const profile = ref<RiderProfile | null>(null);
const submitting = ref(false);
const uploading = ref<'front' | 'back' | ''>('');

const form = reactive({
  realName: '',
  phone: (authState.user?.phone as string) || '',
  idCardNo: '',
  idCardFront: '',
  idCardBack: '',
  serviceArea: '',
});

const canSubmit = computed(() => {
  const status = profile.value?.certStatus;
  return !status || status === 'none' || status === 'rejected';
});

const statusText = computed(() => {
  const value = profile.value;
  if (!value || value.certStatus === 'none') return '尚未提交实名认证，提交后由管理员审核。';
  if (value.certStatus === 'pending') return '认证资料已提交，请等待管理员审核。';
  if (value.certStatus === 'rejected') {
    return `认证被驳回：${value.latestCertification?.rejectReason || '请检查资料后重新提交'}`;
  }
  return `认证已通过，可前往工作台开启接单开关。`;
});

onShow(() => {
  if (!authState.token || authState.user?.role !== 'user') {
    uni.reLaunch({ url: '/pages/index/index' });
    return;
  }
  void load();
});

async function load() {
  try {
    profile.value = await getRiderProfile();
    if (profile.value.realName) form.realName = profile.value.realName;
    if (profile.value.phone) form.phone = profile.value.phone;
    if (profile.value.latestCertification?.serviceArea) {
      form.serviceArea = profile.value.latestCertification.serviceArea;
    }
  } catch (err) {
    toastError(err);
  }
}

function chooseImage(side: 'front' | 'back') {
  if (uploading.value) return;

  uni.chooseImage({
    count: 1,
    sizeType: ['compressed'],
    sourceType: ['camera', 'album'],
    success: async (res) => {
      const path = res.tempFilePaths[0];
      if (!path) return;
      uploading.value = side;
      try {
        const url = await uploadImage(path);
        if (side === 'front') form.idCardFront = url;
        else form.idCardBack = url;
      } catch (err) {
        toastError(err);
      } finally {
        uploading.value = '';
      }
    },
  });
}

async function onSubmit() {
  if (submitting.value) return;

  if (!form.realName.trim()) {
    toastError(new Error('请填写真实姓名'));
    return;
  }
  if (!/^1\d{10}$/.test(form.phone)) {
    toastError(new Error('请填写正确的手机号'));
    return;
  }
  if (!/^\d{17}[\dXx]$/.test(form.idCardNo)) {
    toastError(new Error('请填写正确的身份证号'));
    return;
  }
  if (!form.serviceArea.trim()) {
    toastError(new Error('请填写常用服务区域'));
    return;
  }
  if (!form.idCardFront || !form.idCardBack) {
    toastError(new Error('请上传身份证正反面照片'));
    return;
  }

  submitting.value = true;
  try {
    await submitCertification({
      realName: form.realName.trim(),
      phone: form.phone,
      idCardNo: form.idCardNo.trim().toUpperCase(),
      idCardFront: form.idCardFront,
      idCardBack: form.idCardBack,
      serviceArea: form.serviceArea.trim(),
    });
    toastSuccess('提交成功，等待审核');
    setTimeout(() => uni.navigateBack(), 600);
  } catch (err) {
    toastError(err);
  } finally {
    submitting.value = false;
  }
}
</script>

<style scoped>
.status-card {
  position: relative;
}

.badge {
  display: inline-flex;
  align-items: center;
  height: 40rpx;
  margin-top: 20rpx;
  padding: 0 16rpx;
  border-radius: 8rpx;
  background: #fff1e6;
  color: #ff6a00;
  font-size: 22rpx;
}

.badge-ok {
  background: #eef7ee;
  color: #2f9e5f;
}

.badge-danger {
  background: #fff5f5;
  color: #e5484d;
}

.badge-gray {
  background: #f0f1f3;
  color: #6b7280;
}

.image-row {
  display: flex;
  gap: 20rpx;
}

.image-box {
  flex: 1;
  height: 200rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 1rpx dashed #c0c4cc;
  border-radius: 16rpx;
  background: #fafbfc;
  overflow: hidden;
}

.image {
  width: 100%;
  height: 100%;
}

.image-tip {
  color: #8a9099;
  font-size: 24rpx;
}

.submit-btn {
  margin-top: 40rpx;
}
</style>
