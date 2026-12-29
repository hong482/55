<template>
  <view class="page">
    <view v-if="loading" class="empty">加载中…</view>

    <view v-else-if="addresses.length === 0" class="empty">
      <text>还没有保存地址</text>
      <text class="empty-sub">添加常用地址，下单时可直接选择</text>
    </view>

    <view v-else>
      <view v-for="item in addresses" :key="item.id" class="card addr">
        <view class="addr-head">
          <text class="addr-name">{{ item.contactName }}</text>
          <text class="addr-phone">{{ item.contactPhone }}</text>
          <text v-if="item.isDefault" class="badge">默认</text>
          <text class="badge badge-gray">{{ tagText[item.tag] }}</text>
        </view>
        <text class="addr-detail">{{ fullAddress(item) }}</text>
        <view class="addr-actions">
          <text v-if="!item.isDefault" class="action" @tap="setDefault(item)">设为默认</text>
          <text class="action" @tap="edit(item.id)">编辑</text>
          <text class="action danger" @tap="remove(item)">删除</text>
        </view>
      </view>
    </view>

    <view class="bottom-bar">
      <view class="btn-primary" @tap="edit(0)">新增地址</view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { onShow } from '@dcloudio/uni-app';
import { AddressItem, AddressPayload, deleteAddress, listAddresses, updateAddress } from '@/api/address';
import { authState } from '@/store/auth';
import { toastError, toastSuccess } from '@/utils/feedback';

const addresses = ref<AddressItem[]>([]);
const loading = ref(true);

const tagText: Record<string, string> = {
  home: '家',
  school: '学校',
  company: '公司',
};

onShow(() => {
  if (!authState.token || authState.user?.role !== 'user') {
    uni.reLaunch({ url: '/pages/index/index' });
    return;
  }
  load();
});

async function load() {
  loading.value = true;
  try {
    addresses.value = await listAddresses();
  } catch (err) {
    toastError(err);
  } finally {
    loading.value = false;
  }
}

function fullAddress(item: AddressItem) {
  return `${item.region}${item.detail}${item.houseNo ? ` ${item.houseNo}` : ''}`;
}

function edit(id: number) {
  uni.navigateTo({ url: `/packages/user/pages/address/edit${id ? `?id=${id}` : ''}` });
}

function toPayload(item: AddressItem, isDefault: boolean): AddressPayload {
  return {
    contactName: item.contactName,
    contactPhone: item.contactPhone,
    region: item.region,
    detail: item.detail,
    houseNo: item.houseNo,
    lng: item.lng,
    lat: item.lat,
    tag: item.tag,
    isDefault,
  };
}

async function setDefault(item: AddressItem) {
  try {
    await updateAddress(item.id, toPayload(item, true));
    toastSuccess('已设为默认');
    load();
  } catch (err) {
    toastError(err);
  }
}

function remove(item: AddressItem) {
  uni.showModal({
    title: '删除地址',
    content: `确定删除「${item.contactName}」的地址吗？`,
    confirmColor: '#ff6a00',
    success: async (res) => {
      if (!res.confirm) return;
      try {
        await deleteAddress(item.id);
        toastSuccess('已删除');
        load();
      } catch (err) {
        toastError(err);
      }
    },
  });
}
</script>

<style scoped>
.page {
  padding-bottom: 180rpx;
}

.empty-sub {
  display: block;
  margin-top: 12rpx;
  font-size: 24rpx;
}

.addr-head {
  display: flex;
  align-items: center;
  gap: 16rpx;
}

.addr-name {
  font-size: 32rpx;
  font-weight: 600;
}

.addr-phone {
  color: #4e5661;
  font-size: 28rpx;
}

.addr-detail {
  display: block;
  margin-top: 16rpx;
  color: #4e5661;
  font-size: 26rpx;
  line-height: 40rpx;
}

.addr-actions {
  display: flex;
  justify-content: flex-end;
  gap: 36rpx;
  margin-top: 24rpx;
  padding-top: 24rpx;
  border-top: 1rpx solid #f0f1f3;
}

.action {
  color: #4e5661;
  font-size: 26rpx;
}

.action.danger {
  color: #e5484d;
}

.bottom-bar {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  padding: 20rpx 32rpx calc(20rpx + env(safe-area-inset-bottom));
  background: #ffffff;
  box-shadow: 0 -6rpx 24rpx rgba(31, 35, 41, 0.06);
}
</style>
