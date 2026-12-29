import type { PlatformAdapter } from './types';

/**
 * H5 开发演示适配器。
 * 微信登录、地图选点等能力在浏览器不可用，这里用固定标识与演示坐标替代，
 * 仅用于本地 H5 走查；小程序端仍走各平台真实适配器。
 */
const DEV_LOGIN_CODE_KEY = 'h5_dev_login_code';
const DEMO_LOCATION = { lng: 113.93, lat: 22.54 };

export const h5Adapter: PlatformAdapter = {
  platform: 'weixin',

  login() {
    if (!import.meta.env.DEV) {
      return Promise.reject(new Error('H5 仅支持开发环境演示登录'));
    }
    // 同一浏览器保持固定标识，避免每次登录都创建新用户
    let code = uni.getStorageSync(DEV_LOGIN_CODE_KEY) as string;
    if (!code) {
      code = `h5-dev-${Date.now()}`;
      uni.setStorageSync(DEV_LOGIN_CODE_KEY, code);
    }
    return Promise.resolve({ code, platform: 'weixin' });
  },

  pay() {
    return Promise.resolve('success');
  },

  getLocation() {
    return Promise.resolve(DEMO_LOCATION);
  },

  chooseLocation() {
    return Promise.resolve({
      address: '深圳市南山区科技园',
      name: 'H5 演示位置',
      lng: DEMO_LOCATION.lng,
      lat: DEMO_LOCATION.lat,
    });
  },

  subscribe() {
    return Promise.resolve();
  },
};
