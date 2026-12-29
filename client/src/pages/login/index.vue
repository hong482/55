<template>
  <view class="page">
    <view class="login-head">
      <text class="login-title">{{ roleLabel }}登录</text>
      <text class="login-sub">使用管理员分配的账号进入工作台</text>
    </view>

    <view class="card">
      <view class="field">
        <text class="field-label">账号</text>
        <input
          v-model="username"
          class="field-input"
          placeholder="请输入账号"
          :maxlength="32"
        />
      </view>
      <view class="field">
        <text class="field-label">密码</text>
        <input
          v-model="password"
          class="field-input"
          password
          placeholder="请输入密码"
          :maxlength="32"
        />
      </view>
      <view
        class="btn-primary submit"
        :class="{ disabled: submitting }"
        @tap="submit"
      >
        {{ submitting ? '登录中…' : '登录' }}
      </view>
      <text class="hint">演示账号：{{ role === 'admin' ? 'admin / admin123' : 'cs / cs123456' }}</text>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { onLoad } from '@dcloudio/uni-app';
import { workbenchLogin } from '@/api/auth';
import { authState, activateRole, hasSession, setSession } from '@/store/auth';
import { toastError, toastSuccess } from '@/utils/feedback';

const role = ref<'cs' | 'admin'>('cs');
const username = ref('');
const password = ref('');
const submitting = ref(false);

const roleLabel = computed(() => (role.value === 'admin' ? '管理工作台' : '客服工作台'));

function targetPage() {
  return role.value === 'admin'
    ? '/packages/admin/pages/index/index'
    : '/packages/cs/pages/index/index';
}

onLoad((options) => {
  if (options?.role === 'admin') role.value = 'admin';
  if (hasSession('workbench')) {
    activateRole('workbench');
    if (authState.user?.role === role.value) {
      uni.reLaunch({ url: targetPage() });
    }
  }
});

async function submit() {
  if (submitting.value) return;
  if (!username.value.trim() || !password.value) {
    uni.showToast({ title: '请输入账号和密码', icon: 'none' });
    return;
  }

  submitting.value = true;
  try {
    const result = await workbenchLogin(username.value.trim(), password.value, role.value);
    setSession('workbench', result.token, result.user);
    toastSuccess('登录成功');
    setTimeout(() => uni.reLaunch({ url: targetPage() }), 400);
  } catch (err) {
    toastError(err);
  } finally {
    submitting.value = false;
  }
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
  text-align: center;
}
</style>
