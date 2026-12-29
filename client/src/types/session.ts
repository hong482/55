export type Role = 'user' | 'cs' | 'admin';

export interface SessionUser {
  id: number;
  role: Role;
  nickname: string | null;
  avatarUrl: string | null;
  phone: string | null;
  platform: string;
}
