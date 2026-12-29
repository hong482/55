import { request } from './request';

export type CouponStatus = 'unused' | 'used' | 'expired';

export interface Coupon {
  id: number;
  couponNo: string;
  userId: number;
  amountCents: number;
  status: CouponStatus;
  remark: string | null;
  sourceTicketId: number | null;
  orderId: number | null;
  issuedBy: number | null;
  issuedRole: string;
  expireAt: string;
  usedAt: string | null;
  usedOrderId: number | null;
  createdAt: string;
}

export function listCoupons(status?: CouponStatus) {
  const query = status ? `?status=${status}` : '';
  return request<{
    list: Coupon[];
    summary: { unused: number; used: number; expired: number };
    total: number;
  }>(`/api/compensations${query}`);
}
