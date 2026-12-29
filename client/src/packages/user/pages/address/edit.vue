<template>
  <view class="page">
    <view class="card">
      <view class="field">
        <text class="field-label">联系人</text>
        <input v-model="form.contactName" class="field-input" placeholder="如：张同学" :maxlength="32" />
      </view>

      <view class="field">
        <text class="field-label">手机号</text>
        <input
          v-model="form.contactPhone"
          class="field-input"
          type="number"
          placeholder="用于骑士联系"
          :maxlength="11"
        />
      </view>

      <view class="field">
        <text class="field-label">地图选点</text>
        <view class="field-row map-row" @tap="pickOnMap">
          <text :class="form.lng ? 'map-value' : 'map-placeholder'">{{ mapLabel }}</text>
          <text class="map-action">选择位置</text>
        </view>
      </view>

      <view class="field">
        <text class="field-label">区域</text>
        <input v-model="form.region" class="field-input" placeholder="如：南山区科技园" :maxlength="128" />
      </view>

      <view class="field">
        <text class="field-label">详细地址</text>
        <input v-model="form.detail" class="field-input" placeholder="楼栋 / 园区 / 街道" :maxlength="255" />
      </view>

      <view class="field">
        <text class="field-label">门牌号（选填）</text>
        <input v-model="form.houseNo" class="field-input" placeholder="如：3 栋 502" :maxlength="64" />
      </view>

      <view class="field">
        <text class="field-label">地址标签</text>
        <picker :range="tagLabels" :value="tagIndex" @change="onTagChange">
          <view class="field-row picker-row">
            <text>{{ tagLabels[tagIndex] }}</text>
            <text class="row-arrow">›</text>
          </view>
        </picker>
      </view>

      <view class="field">
        <view class="field-row">
          <text class="field-label no-margin">设为默认地址</text>
          <switch :checked="form.isDefault" color="#ff6a00" @change="onDefaultChange" />
        </view>
      </view>
    </view>

    <view class="btn-primary save" :class="{ disabled: saving }" @tap="save">
      {{ saving ? '保存中…' : '保存地址' }}
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, reactive, ref } from 'vue';
import { onLoad } from '@dcloudio/uni-app';
import { adapter } from '@/adapters';
import { AddressTag, createAddress, listAddresses, updateAddress } from '@/api/address';
import { authState } from '@/store/auth';
import { toastError, toastSuccess } from '@/utils/feedback';

const tagOptions: { value: AddressTag; label: string }[] = [
  { value: 'home', label: '家' },
  { value: 'school', label: '学校' },
  { value: 'company', label: '公司' },
];
const tagLabels = tagOptions.map((t) => t.label);

const form = reactive({
  id: 0,
  contactName: '',
  contactPhone: '',
  region: '',
  detail: '',
  houseNo: '',
  lng: 0,
  lat: 0,
  tag: 'home' as AddressTag,
  isDefault: true,
});

const mapName = ref('');
const saving = ref(false);

const tagIndex = computed(() => tagOptions.findIndex((t) => t.value === form.tag));

const mapLabel = computed(() => {
  if (!form.lng || !form.lat) return '未选择位置';
  return mapName.value || `${form.lng.toFixed(5)}, ${form.lat.toFixed(5)}`;
});

onLoad(async (options) => {
  if (!authState.token || authState.user?.role !== 'user') {
    uni.reLaunch({ url: '/pages/index/index' });
    return;
  }

  const id = Number(options?.id || 0);
  if (!id) {
    uni.setNavigationBarTitle({ title: '新增地址' });
    return;
  }

  form.id = id;
  uni.setNavigationBarTitle({ title: '编辑地址' });

  try {
    const list = await listAddresses();
    const item = list.find((a) => a.id === id);
    if (!item) {
      toastError(new Error('地址不存在'));
      return;
    }
    form.contactName = item.contactName;
    form.contactPhone = item.contactPhone;
    form.region = item.region;
    form.detail = item.detail;
    form.houseNo = item.houseNo || '';
    form.lng = item.lng;
    form.lat = item.lat;
    form.tag = item.tag;
    form.isDefault = item.isDefault;
    mapName.value = item.region;
  } catch (err) {
    toastError(err);
  }
});

function onTagChange(e: { detail: { value: string | number } }) {
  form.tag = tagOptions[Number(e.detail.value)].value;
}

function onDefaultChange(e: Event) {
  const detail = (e as unknown as { detail?: { value?: boolean } }).detail;
  form.isDefault = Boolean(detail?.value);
}

async function pickOnMap() {
  try {
    const res = await adapter.chooseLocation();
    form.lng = res.lng;
    form.lat = res.lat;
    mapName.value = res.name || res.address;
    if (res.address) form.region = res.address;
    if (res.name && !form.detail) form.detail = res.name;
  } catch (err) {
    toastError(err);
  }
}

async function save() {
  if (saving.value) return;

  if (!form.contactName.trim()) return uni.showToast({ title: '请填写联系人', icon: 'none' });
  if (!/^1[3-9]\d{9}$/.test(form.contactPhone)) {
    return uni.showToast({ title: '请填写正确的手机号', icon: 'none' });
  }
  if (!form.lng || !form.lat) {
    return uni.showToast({ title: '请在地图上选择位置', icon: 'none' });
  }
  if (!form.region.trim() || !form.detail.trim()) {
    return uni.showToast({ title: '请填写区域与详细地址', icon: 'none' });
  }

  const payload = {
    contactName: form.contactName.trim(),
    contactPhone: form.contactPhone,
    region: form.region.trim(),
    detail: form.detail.trim(),
    houseNo: form.houseNo.trim() || null,
    lng: form.lng,
    lat: form.lat,
    tag: form.tag,
    isDefault: form.isDefault,
  };

  saving.value = true;
  try {
    if (form.id) {
      await updateAddress(form.id, payload);
    } else {
      await createAddress(payload);
    }
    toastSuccess('已保存');
    setTimeout(() => uni.navigateBack(), 400);
  } catch (err) {
    toastError(err);
  } finally {
    saving.value = false;
  }
}
</script>

<style scoped>
.map-row {
  padding: 0 24rpx;
  border-radius: 16rpx;
  background: #f5f6f8;
}

.map-placeholder {
  color: #9aa0a6;
  font-size: 28rpx;
}

.map-value {
  flex: 1;
  overflow: hidden;
  color: #1f2329;
  font-size: 28rpx;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.map-action {
  color: #ff6a00;
  font-size: 26rpx;
}

.picker-row {
  padding: 0 24rpx;
  border-radius: 16rpx;
  background: #f5f6f8;
  font-size: 28rpx;
}

.no-margin {
  margin-bottom: 0;
}

.save {
  margin-top: 40rpx;
}
</style>
