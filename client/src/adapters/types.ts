export type Platform = 'weixin' | 'alipay' | 'toutiao';

export interface PlatformAdapter {
  readonly platform: Platform;
  login(): Promise<{ code: string; platform: Platform }>;
  pay(params: Record<string, unknown>): Promise<'success' | 'cancel' | 'fail'>;
  getLocation(): Promise<{ lng: number; lat: number }>;
  chooseLocation(): Promise<{ address: string; name: string; lng: number; lat: number }>;
  subscribe(tmplIds: string[]): Promise<void>;
}
