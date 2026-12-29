import type { PlatformAdapter } from './types';

export const weixinAdapter: PlatformAdapter = {
  platform: 'weixin',

  login() {
    return new Promise((resolve, reject) => {
      uni.login({
        provider: 'weixin',
        success: (res) => resolve({ code: res.code, platform: 'weixin' }),
        fail: (err) => reject(new Error(err.errMsg || '微信登录失败')),
      });
    });
  },

  pay() {
    // M2 接入模拟支付后在此调用 uni.requestPayment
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
