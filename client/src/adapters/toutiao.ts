import type { PlatformAdapter } from './types';

/**
 * 抖音小程序预留实现。接入时同样只需补 manifest.json 的 appid。
 */
export const toutiaoAdapter: PlatformAdapter = {
  platform: 'toutiao',

  login() {
    return new Promise((resolve, reject) => {
      uni.login({
        provider: 'toutiao' as never,
        success: (res) => resolve({ code: res.code, platform: 'toutiao' }),
        fail: (err) => reject(new Error(err.errMsg || '抖音登录失败')),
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
