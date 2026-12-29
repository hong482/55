import type { SessionUser } from '@/types/session';
import { request } from './request';

export interface LoginResult {
  token: string;
  user: SessionUser;
  mock?: boolean;
}

export function userLogin(phone: string, password: string) {
  return request<LoginResult>('/api/auth/user/login', {
    method: 'POST',
    auth: false,
    data: { phone, password },
  });
}

export function workbenchLogin(username: string, password: string, role: 'cs' | 'admin') {
  return request<LoginResult>('/api/auth/workbench/login', {
    method: 'POST',
    auth: false,
    data: { username, password, role },
  });
}

export function fetchProfile() {
  return request<SessionUser>('/api/auth/me');
}

/** 注销当前登录账号（用户端与骑士端共用） */
export function deleteMyAccount() {
  return request<{ status: string }>('/api/auth/account', { method: 'DELETE' });
}
