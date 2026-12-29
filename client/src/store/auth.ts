import { reactive } from 'vue';
import {
  ACTIVE_ROLE_KEY,
  RIDER_TOKEN_KEY,
  RIDER_USER_KEY,
  TOKEN_KEY,
  USER_KEY,
  WORKBENCH_TOKEN_KEY,
  WORKBENCH_USER_KEY,
} from '@/constants';
import type { SessionUser } from '@/types/session';

/** 应用身份：用户端、骑士端、工作台（客服/管理） */
export type AuthRole = 'user' | 'rider' | 'workbench';

const STORAGE: Record<AuthRole, { tokenKey: string; userKey: string }> = {
  user: { tokenKey: TOKEN_KEY, userKey: USER_KEY },
  rider: { tokenKey: RIDER_TOKEN_KEY, userKey: RIDER_USER_KEY },
  workbench: { tokenKey: WORKBENCH_TOKEN_KEY, userKey: WORKBENCH_USER_KEY },
};

interface StoredSession {
  token: string;
  user: SessionUser;
}

function readSession(role: AuthRole): StoredSession | null {
  const { tokenKey, userKey } = STORAGE[role];
  const token = uni.getStorageSync(tokenKey);
  const user = uni.getStorageSync(userKey);
  if (!token || !user) return null;
  return { token: token as string, user: user as SessionUser };
}

function readActiveRole(): AuthRole {
  const saved = uni.getStorageSync(ACTIVE_ROLE_KEY);
  return saved === 'rider' || saved === 'workbench' ? saved : 'user';
}

const activeRole = readActiveRole();
const initialSession = readSession(activeRole);

export const authState = reactive({
  /** 当前身份下的 token */
  token: initialSession?.token || '',
  /** 当前身份下的账号信息 */
  user: initialSession?.user || null,
  /** 当前正在使用的身份，用户端与骑士端各自保留独立会话 */
  role: activeRole as AuthRole,
});

/** 指定身份是否已登录 */
export function hasSession(role: AuthRole) {
  return Boolean(readSession(role));
}

/** 切换应用身份，加载该身份自己的会话，不影响其他身份 */
export function activateRole(role: AuthRole) {
  authState.role = role;
  uni.setStorageSync(ACTIVE_ROLE_KEY, role);
  const session = readSession(role);
  authState.token = session?.token || '';
  authState.user = session?.user || null;
}

/** 当前身份的 token，供接口请求使用 */
export function getActiveToken() {
  return authState.token;
}

/** 为指定身份保存会话并切换过去 */
export function setSession(role: AuthRole, token: string, user: SessionUser) {
  const { tokenKey, userKey } = STORAGE[role];
  uni.setStorageSync(tokenKey, token);
  uni.setStorageSync(userKey, user);
  activateRole(role);
}

/** 退出指定身份（默认当前身份），其他身份保持登录 */
export function clearSession(role: AuthRole = authState.role) {
  const { tokenKey, userKey } = STORAGE[role];
  uni.removeStorageSync(tokenKey);
  uni.removeStorageSync(userKey);
  if (role === authState.role) {
    authState.token = '';
    authState.user = null;
  }
}
