<template>
  <view class="page">
    <view class="login-head">
      <text class="login-title">{{ roleLabel }}登录</text>
      <text class="login-sub">{{ roleHint }}</text>
    </view>

    <view class="card">
      <view class="field">
        <text class="field-label">手机号</text>
        <input
          v-model="phone"
          class="field-input"
          type="number"
          :maxlength="11"
          placeholder="请输入 11 位手机号"
        />
      </view>
      <view class="field">
        <text class="field-label">密码</text>
        <input
          v-model="password"
          class="field-input"
          password
          :maxlength="32"
          placeholder="请输入密码，至少 6 位"
        />
      </view>
      <view class="btn-primary submit" :class="{ disabled: submitting }" @tap="submit">
        {{ submitting ? '登录中…' : '登录' }}
      </view>
      <text class="hint">手机号首次登录将自动注册新账号，密码即为此手机号后续登录密码</text>
    </view>

    <view class="btn-ghost back" @tap="backToLaunch">返回角色选择</view>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { onLoad } from '@dcloudio/uni-app';
import { userLogin } from '@/api/auth';
import { activateRole, hasSession, setSession } from '@/store/auth';
import { toastError, toastSuccess } from '@/utils/feedback';

const role = ref<'user' | 'rider'>('user');
const phone = ref('');
const password = ref('');
const submitting = ref(false);

const roleLabel = computed(() => (role.value === 'rider' ? '骑士端' : '用户端'));
const roleHint = computed(() =>
  role.value === 'rider' ? '登录后完成实名认证即可接单' : '每个手机号对应一个独立账号',
);

function targetPage() {
  return role.value === 'rider'
    ? '/packages/rider/pages/index/index'
    : '/packages/user/pages/home/index';
}

onLoad((options) => {
  if (options?.role === 'rider') role.value = 'rider';
  uni.setNavigationBarTitle({ title: `${roleLabel.value}登录` });
  if (hasSession(role.value)) {
    activateRole(role.value);
    uni.reLaunch({ url: targetPage() });
  }
});

async function submit() {
  if (submitting.value) return;
  if (!/^1\d{10}$/.test(phone.value)) {
    uni.showToast({ title: '请输入正确的手机号', icon: 'none' });
    return;
  }
  if (password.value.length < 6) {
    uni.showToast({ title: '密码至少 6 位', icon: 'none' });
    return;
  }

  submitting.value = true;
  try {
    const result = await userLogin(phone.value, password.value);
    setSession(role.value === 'rider' ? 'rider' : 'user', result.token, result.user);
    toastSuccess('登录成功');
    setTimeout(() => uni.reLaunch({ url: targetPage() }), 300);
  } catch (err) {
    toastError(err);
  } finally {
    submitting.value = false;
  }
}

function backToLaunch() {
  uni.reLaunch({ url: '/pages/index/index' });
}
</script>

<style scoped>
.page {
  padding: 56rpx 40rpx;
}

.login-head {
  padding: 0 8rpx 16rpx;
}

.login-title {
  display: block;
  font-size: 48rpx;
  font-weight: 600;
}

.login-sub {
  display: block;
  margin-top: 14rpx;
  color: #8a9099;
  font-size: 26rpx;
}

.submit {
  margin-top: 48rpx;
}

.hint {
  display: block;
  margin-top: 28rpx;
  color: #9aa0a6;
  font-size: 24rpx;
  line-height: 36rpx;
  text-align: center;
}

.back {
  margin-top: 40rpx;
}
</style>
