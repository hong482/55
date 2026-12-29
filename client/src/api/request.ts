import { clearSession, getActiveToken } from '@/store/auth';

export const BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://192.168.43.44:3000';

interface ApiEnvelope<T> {
  code: number;
  message: string;
  data: T;
}

type Method = 'GET' | 'POST' | 'PUT' | 'DELETE';

export interface RequestOptions {
  method?: Method;
  data?: unknown;
  auth?: boolean;
}

export function request<T>(url: string, options: RequestOptions = {}): Promise<T> {
  const token = getActiveToken();

  return new Promise((resolve, reject) => {
    uni.request({
      url: `${BASE_URL}${url}`,
      method: options.method || 'GET',
      data: options.data as Record<string, unknown> | undefined,
      header: {
        'Content-Type': 'application/json',
        ...(options.auth !== false && token ? { Authorization: `Bearer ${token}` } : {}),
      },
      success: (res) => {
        const body = res.data as ApiEnvelope<T>;

        if (res.statusCode === 401) {
          clearSession();
          uni.reLaunch({ url: '/pages/index/index' });
          reject(new Error(body?.message || '登录已失效，请重新登录'));
          return;
        }

        if (res.statusCode >= 200 && res.statusCode < 300 && body?.code === 0) {
          resolve(body.data);
          return;
        }

        reject(new Error(body?.message || `请求失败（${res.statusCode}）`));
      },
      fail: (err) => reject(new Error(err.errMsg || '网络异常，请检查后端服务是否已启动')),
    });
  });
}
