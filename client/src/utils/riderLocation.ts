import { RIDER_LOCATION_KEY } from '@/constants';

export interface RiderViewLocation {
  lng: number;
  lat: number;
  name?: string;
  address?: string;
}

/** 读取骑手手动选择的查看位置；为空表示使用实时定位 */
export function getRiderViewLocation(): RiderViewLocation | null {
  const value = uni.getStorageSync(RIDER_LOCATION_KEY) as RiderViewLocation | '';
  if (!value || typeof value !== 'object') return null;
  if (!Number.isFinite(value.lng) || !Number.isFinite(value.lat)) return null;
  return value;
}

/** 保存或清除骑手手动选择的查看位置 */
export function saveRiderViewLocation(location: RiderViewLocation | null) {
  if (location) {
    uni.setStorageSync(RIDER_LOCATION_KEY, location);
  } else {
    uni.removeStorageSync(RIDER_LOCATION_KEY);
  }
}

export function formatRiderViewLocation(location: RiderViewLocation): string {
  const label = location.name || location.address;
  if (label) return label;
  return `${location.lng.toFixed(4)}, ${location.lat.toFixed(4)}`;
}
