import { request } from './request';
import type { PricingBreakdown } from './order';

export interface RiderCertificationInfo {
  id: number;
  status: 'pending' | 'approved' | 'rejected';
  rejectReason: string | null;
  serviceArea: string;
  createdAt: string;
  reviewedAt: string | null;
}

export interface RiderProfile {
  id: number | null;
  realName: string | null;
  phone: string | null;
  certStatus: 'none' | 'pending' | 'approved' | 'rejected';
  rating: number;
  ratingCount: number;
  completedOrders: number;
  activeOrders: number;
  acceptEnabled: boolean;
  bannedUntil: string | null;
  lastLng: number | null;
  lastLat: number | null;
  lastLocatedAt: string | null;
  qualification: { eligible: boolean; reasons: string[] };
  latestCertification: RiderCertificationInfo | null;
}

export interface CertificationPayload {
  realName: string;
  phone: string;
  idCardNo: string;
  idCardFront: string;
  idCardBack: string;
  serviceArea: string;
}

export interface PoolOrder {
  id: number;
  orderNo: string;
  itemType: string;
  /** 是否为当前账号自己发布的订单（仅展示，不可抢） */
  isOwn: boolean;
  weightKg: number;
  pickup: { address: string; phone: string };
  delivery: { address: string };
  distanceM: number;
  riderIncomeCents: number;
  expectedPickupAt: string;
  grabRadiusM: number;
  createdAt: string;
}

export interface PoolResult {
  list: PoolOrder[];
  total: number;
  page: number;
  pageSize: number;
  eligible: boolean;
  reasons: string[];
  radiusM: number;
  location: { lng: number; lat: number };
}

export interface RiderOrder {
  id: number;
  orderNo: string;
  status: string;
  itemType: string;
  weightKg: number;
  remark: string | null;
  pickup: { name: string; phone: string; address: string; lng: number; lat: number };
  delivery: { name: string; phone: string; address: string; lng: number; lat: number };
  distanceM: number;
  pricing: PricingBreakdown;
  totalCents: number;
  expectedPickupAt: string;
  acceptedAt: string | null;
  arrivedAt: string | null;
  pickedAt: string | null;
  deliveredAt: string | null;
  completedAt: string | null;
  deliveryNote: string | null;
  deliveryPhoto: string | null;
  createdAt: string;
  statusLogs?: {
    fromStatus: string;
    toStatus: string;
    operatorType: string;
    remark: string | null;
    createdAt: string;
  }[];
  latestTrack?: { lng: number; lat: number; reportedAt: string } | null;
}

export interface RiderIncomeItem {
  id: number;
  orderId: number;
  orderNo: string;
  amountCents: number;
  platformFeeCents: number;
  settledAt: string;
}

export interface RiderPenaltyItem {
  id: number;
  amountCents: number;
  reason: string;
  createdAt: string;
}

export interface RiderIncomeResult {
  summary: {
    totalCents: number;
    grossCents: number;
    penaltyCents: number;
    todayCents: number;
    orderCount: number;
  };
  penalties: RiderPenaltyItem[];
  list: RiderIncomeItem[];
  total: number;
  page: number;
  pageSize: number;
}

export function getRiderProfile() {
  return request<RiderProfile>('/api/rider/profile');
}

export function submitCertification(payload: CertificationPayload) {
  return request<{ riderId: number; certificationId: number; certStatus: string }>(
    '/api/rider/certification',
    { method: 'POST', data: payload },
  );
}

export function setAcceptSwitch(enabled: boolean) {
  return request<RiderProfile>('/api/rider/accept-switch', {
    method: 'PUT',
    data: { enabled },
  });
}

export function reportLocation(lng: number, lat: number) {
  return request<{ lng: number; lat: number; locatedAt: string }>('/api/rider/location', {
    method: 'POST',
    data: { lng, lat },
  });
}

export function getOrderPool(params: {
  lng?: number;
  lat?: number;
  sort?: 'created' | 'distance' | 'income';
  page?: number;
  pageSize?: number;
}) {
  const query = Object.entries(params)
    .filter(([, value]) => value !== undefined)
    .map(([key, value]) => `${key}=${encodeURIComponent(String(value))}`)
    .join('&');

  return request<PoolResult>(`/api/rider/orders/pool?${query}`);
}

export function grabOrder(id: number, location?: { lng?: number; lat?: number }) {
  return request<RiderOrder>(`/api/rider/orders/${id}/grab`, {
    method: 'POST',
    data: location || {},
  });
}

export function listActiveRiderOrders() {
  return request<{ list: RiderOrder[] }>('/api/rider/orders/active');
}

export function getRiderOrderDetail(id: number) {
  return request<RiderOrder>(`/api/rider/orders/${id}`);
}

export function arrivePickup(id: number) {
  return request<RiderOrder>(`/api/rider/orders/${id}/arrive`, { method: 'POST', data: {} });
}

export function pickupOrder(id: number, payload: { code?: string; photo?: string }) {
  return request<RiderOrder>(`/api/rider/orders/${id}/pickup`, {
    method: 'POST',
    data: payload,
  });
}

export function deliverOrder(id: number, payload: { photo: string; note?: string }) {
  return request<RiderOrder>(`/api/rider/orders/${id}/deliver`, {
    method: 'POST',
    data: payload,
  });
}

export function cancelRiderOrder(id: number, reason: 'vehicle' | 'contact' | 'item' | 'other') {
  return request<RiderOrder>(`/api/rider/orders/${id}/cancel`, {
    method: 'POST',
    data: { reason },
  });
}

export function reportTrack(id: number, lng: number, lat: number) {
  return request<{ reportedAt: string }>(`/api/rider/orders/${id}/track`, {
    method: 'POST',
    data: { lng, lat },
  });
}

export function listRiderIncomes(params: { page?: number; pageSize?: number }) {
  const query = Object.entries(params)
    .filter(([, value]) => value !== undefined)
    .map(([key, value]) => `${key}=${encodeURIComponent(String(value))}`)
    .join('&');

  return request<RiderIncomeResult>(`/api/rider/incomes?${query}`);
}
