import type { PlatformAdapter } from './types';

/**
 * 支付宝小程序预留实现。当前使用 uni 统一 API，
 * 接入支付宝端时只需在 manifest.json 补 appid 并在平台侧完成授权配置。
 */
export const alipayAdapter: PlatformAdapter = {
  platform: 'alipay',

  login() {
    return new Promise((resolve, reject) => {
      uni.login({
        provider: 'alipay' as never,
        success: (res) => resolve({ code: res.code, platform: 'alipay' }),
        fail: (err) => reject(new Error(err.errMsg || '支付宝登录失败')),
      });
    });
  },

  pay() {
    return Promise.resolve('fail');
  },

  getLocation() {
    return new Promise((resolve, reject) => {
      uni.getLocation({
        type: 'gcj02',
        success: (res) => resolve({ lng: res.longitude, lat: res.latitude }),
        fail: (err) => reject(new Error(err.errMsg || '定位失败')),
      });
    });
  },

  chooseLocation() {
    return new Promise((resolve, reject) => {
      uni.chooseLocation({
        success: (res) =>
          resolve({
            address: res.address || '',
            name: res.name || '',
            lng: res.longitude,
            lat: res.latitude,
          }),
        fail: (err) => reject(new Error(err.errMsg || '选择位置失败')),
      });
    });
  },

  subscribe(tmplIds: string[]) {
    return new Promise((resolve, reject) => {
      uni.requestSubscribeMessage({
        tmplIds,
        success: () => resolve(),
        fail: (err) => reject(new Error(err.errMsg || '订阅失败')),
      });
    });
  },
};
