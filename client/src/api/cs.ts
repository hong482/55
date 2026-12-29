import { request } from './request';
import { Coupon } from './coupon';
import { OrderDetail, OrderItem } from './order';

export interface CsTodo {
  appealPending: number;
  escalated: number;
  timeoutAccept: number;
  timeoutDeliver: number;
  riderCancelToday: number;
  badReviews: number;
}

export interface CsUserBrief {
  id: number;
  nickname: string;
  phone: string;
  createdAt?: string;
}

export interface CsRiderBrief {
  id: number;
  realName: string;
  phone: string;
  rating: number;
  ratingCount: number;
  completedOrders: number;
  activeOrders?: number;
  certStatus?: string;
  acceptEnabled?: boolean;
  bannedUntil?: string | null;
  violationCount?: number;
  recentViolations?: {
    id: number;
    type: string;
    action: string;
    description: string;
    days: number | null;
    expireAt: string | null;
    createdAt: string;
  }[];
}

export interface CsPayment {
  paymentNo: string;
  provider: string;
  amountCents: number;
  status: string;
  paidAt: string | null;
  createdAt: string;
}

export interface CsOrderTicket {
  id: number;
  ticketNo: string;
  type: string;
  source: string;
  status: string;
  result: string | null;
  description: string;
  createdAt: string;
}

export type CsOrderDetail = Omit<
  OrderDetail,
  'rider' | 'appeal' | 'canReview' | 'canAppeal' | 'latestTrack' | 'coupon'
> & {
  user: CsUserBrief | null;
  rider: CsRiderBrief | null;
  payments: CsPayment[];
  tickets: CsOrderTicket[];
  tracks: { lng: number; lat: number; reportedAt: string }[];
  compensations: Coupon[];
};

export interface CsOrderListItem extends OrderItem {
  user: CsUserBrief | null;
}

export interface PageResult<T> {
  list: T[];
  total: number;
  page: number;
  pageSize: number;
}

export interface CsTicket {
  id: number;
  ticketNo: string;
  orderId: number;
  type: 'appeal' | 'complaint';
  source: string;
  status: 'open' | 'processing' | 'resolved' | 'escalated';
  description: string;
  images: string[];
  result: 'refund' | 'reject' | 'compensation' | null;
  resultRemark: string | null;
  prevOrderStatus: string | null;
  firstResponseAt: string | null;
  closedAt: string | null;
  createdAt: string;
  order: {
    id: number;
    orderNo: string;
    status: string;
    totalCents: number;
    pickupAddress: string;
    deliveryAddress: string;
    createdAt: string;
  } | null;
  user: CsUserBrief | null;
  rider: CsRiderBrief | null;
}

export interface CsTicketDetail extends CsTicket {
  history: {
    id: number;
    ticketNo: string;
    type: string;
    status: string;
    description: string;
    result: string | null;
    createdAt: string;
  }[];
}

export function getCsTodos() {
  return request<CsTodo>('/api/cs/todos');
}

export function searchCsOrders(params: {
  orderNo?: string;
  phone?: string;
  status?: string;
  dateFrom?: string;
  dateTo?: string;
  timeout?: 'accept' | 'deliver';
  riderCancel?: '1';
  page?: number;
  pageSize?: number;
}) {
  const query = Object.entries(params)
    .filter(([, value]) => value !== undefined && String(value) !== '')
    .map(([key, value]) => `${key}=${encodeURIComponent(String(value))}`)
    .join('&');
  return request<PageResult<CsOrderListItem>>(`/api/cs/orders?${query}`);
}

export function getCsOrderDetail(id: number) {
  return request<CsOrderDetail>(`/api/cs/orders/${id}`);
}

export function forceCancelOrder(
  id: number,
  payload: { reason: string; responsibility: 'user' | 'rider' | 'platform' },
) {
  return request<OrderItem>(`/api/cs/orders/${id}/force-cancel`, {
    method: 'POST',
    data: payload,
  });
}

export function refundCsOrder(id: number, payload: { reason: string }) {
  return request<OrderItem>(`/api/cs/orders/${id}/refund`, { method: 'POST', data: payload });
}

export function arbitrateOrder(id: number, payload: { description: string }) {
  return request<CsTicket>(`/api/cs/orders/${id}/arbitrate`, {
    method: 'POST',
    data: payload,
  });
}

export function listCsTickets(params: {
  type?: 'appeal' | 'complaint';
  status?: 'open' | 'processing' | 'resolved' | 'escalated' | 'active';
  page?: number;
  pageSize?: number;
}) {
  const query = Object.entries(params)
    .filter(([, value]) => value !== undefined && String(value) !== '')
    .map(([key, value]) => `${key}=${encodeURIComponent(String(value))}`)
    .join('&');
  return request<PageResult<CsTicket>>(`/api/cs/tickets?${query}`);
}

export function getCsTicket(id: number) {
  return request<CsTicketDetail>(`/api/cs/tickets/${id}`);
}

export function resolveCsTicket(
  id: number,
  payload: { result: 'refund' | 'reject' | 'compensation'; remark: string; amountCents?: number },
) {
  return request<CsTicket>(`/api/cs/tickets/${id}/resolve`, {
    method: 'POST',
    data: payload,
  });
}

export function issueCsCoupon(payload: {
  userId?: number;
  orderId?: number;
  ticketId?: number;
  amountCents: number;
  remark: string;
}) {
  return request<Coupon>('/api/cs/compensations', { method: 'POST', data: payload });
}
