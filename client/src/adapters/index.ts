import type { PlatformAdapter } from './types';
import { alipayAdapter } from './alipay';
// #ifdef H5
import { h5Adapter } from './h5';
// #endif
import { toutiaoAdapter } from './toutiao';
import { weixinAdapter } from './weixin';

export type { Platform, PlatformAdapter } from './types';

/**
 * 平台差异的唯一入口。页面层只依赖本函数返回的适配器，
 * 条件编译只允许出现在 adapters/ 目录内。
 */
export function getAdapter(): PlatformAdapter {
  // #ifdef MP-WEIXIN
  return weixinAdapter;
  // #endif
  // #ifdef MP-ALIPAY
  return alipayAdapter;
  // #endif
  // #ifdef MP-TOUTIAO
  return toutiaoAdapter;
  // #endif
  // #ifdef H5
  return h5Adapter;
  // #endif
  return weixinAdapter;
}

export const adapter: PlatformAdapter = getAdapter();
