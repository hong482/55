import { request } from './request';

export interface PendingCertification {
  id: number;
  riderId: number;
  realName: string;
  idCardNo: string;
  idCardFront: string;
  idCardBack: string;
  serviceArea: string;
  status: string;
  rejectReason: string | null;
  createdAt: string;
  rider: {
    id: number;
    userId: number;
    realName: string;
    phone: string;
    certStatus: string;
    rating: number;
    completedOrders: number;
    activeOrders: number;
  } | null;
}

export function listPendingCertifications() {
  return request<{ list: PendingCertification[]; total: number }>('/api/admin/riders/pending');
}

export function reviewCertification(id: number, approved: boolean, rejectReason?: string) {
  return request<{ id: number; status: string; rejectReason: string | null }>(
    `/api/admin/riders/${id}/review`,
    { method: 'POST', data: { approved, rejectReason } },
  );
}

export interface WeightRule {
  maxKg?: number;
  feeCents?: number;
  overKg?: number;
  stepKg?: number;
  stepFeeCents?: number;
}

export interface PricingVersion {
  id: number;
  cityCode: string;
  basePriceCents: number;
  baseDistanceM: number;
  perKmCents: number;
  roadFactor: number;
  weightRules: WeightRule[];
  nightFeeCents: number;
  nightStart: string;
  nightEnd: string;
  maxAmountCents: number;
  serviceRadiusM: number;
  grabRadiusM: number;
  platformFeeRate: number;
  minRating: number;
  versionNo: number;
  changeReason: string | null;
  createdBy: number | null;
  isActive: boolean;
  createdAt: string;
}

export type PricingVersionInput = Omit<
  PricingVersion,
  'id' | 'versionNo' | 'createdBy' | 'isActive' | 'createdAt'
>;

export function listPricingConfigs() {
  return request<{ list: PricingVersion[]; active: PricingVersion | null }>(
    '/api/admin/pricing-configs',
  );
}

export function createPricingVersion(payload: PricingVersionInput) {
  return request<PricingVersion>('/api/admin/pricing-configs', {
    method: 'POST',
    data: payload,
  });
}

export interface AdminDashboard {
  date: string;
  metrics: {
    orderCount: number;
    paidOrderCount: number;
    gmvCents: number;
    refundCents: number;
    netCents: number;
    cancelRate: number;
    avgAcceptSeconds: number;
    avgDeliverSeconds: number;
    onlineRiderCount: number;
    activeRiderCount: number;
    avgRating: number;
  };
  statusDistribution: { status: string; count: number }[];
  ratingDistribution: { rating: number; count: number }[];
  trend: { date: string; orderCount: number; gmvCents: number }[];
  todos: {
    pendingCerts: number;
    appealPending: number;
    escalated: number;
    timeoutAccept: number;
    timeoutDeliver: number;
    riderCancelToday: number;
    badReviews: number;
  };
}

export function getAdminDashboard(date?: string) {
  return request<AdminDashboard>(`/api/admin/dashboard${date ? `?date=${date}` : ''}`);
}

export interface AdminRider {
  id: number;
  userId: number;
  realName: string;
  phone: string;
  certStatus: string;
  rating: number;
  ratingCount: number;
  completedOrders: number;
  activeOrders: number;
  acceptEnabled: boolean;
  bannedUntil: string | null;
  lastLocatedAt: string | null;
  createdAt: string;
  violationCount: number;
}

export interface AdminRiderDetail extends AdminRider {
  certifications: {
    id: number;
    status: string;
    serviceArea: string;
    rejectReason: string | null;
    reviewedAt: string | null;
    createdAt: string;
  }[];
  violations: {
    id: number;
    orderId: number | null;
    type: string;
    source: string;
    action: string;
    description: string;
    days: number | null;
    expireAt: string | null;
    createdAt: string;
  }[];
  incomeSummary: {
    settledCents: number;
    frozenCents: number;
    revokedCents: number;
    penaltyCents: number;
    netCents: number;
    orderCount: number;
  };
  recentOrders: {
    id: number;
    orderNo: string;
    status: string;
    totalCents: number;
    riderIncomeCents: number;
    createdAt: string;
  }[];
}

export function listAdminRiders(params: {
  keyword?: string;
  status?: 'all' | 'approved' | 'pending' | 'banned';
  page?: number;
  pageSize?: number;
}) {
  const query = Object.entries(params)
    .filter(([, value]) => value !== undefined && String(value) !== '')
    .map(([key, value]) => `${key}=${encodeURIComponent(String(value))}`)
    .join('&');
  return request<{ list: AdminRider[]; total: number; page: number; pageSize: number }>(
    `/api/admin/riders?${query}`,
  );
}

export function getAdminRider(id: number) {
  return request<AdminRiderDetail>(`/api/admin/riders/${id}`);
}

export function penalizeRider(
  id: number,
  payload: {
    action: 'warning' | 'ban' | 'unban' | 'deduct';
    reason: string;
    days?: number;
    amountCents?: number;
  },
) {
  return request<{ rider: AdminRider; violation: Record<string, unknown> }>(
    `/api/admin/riders/${id}/penalties`,
    { method: 'POST', data: payload },
  );
}
