import { request } from './request';
import { Coupon } from './coupon';

export interface QuoteInput {
  pickupAddressId: number;
  deliveryAddressId: number;
  weightKg: number;
  pickupAt: string;
  couponId?: number;
}

export interface PricingBreakdown {
  configId: number;
  cityCode: string;
  straightDistanceM: number;
  distanceM: number;
  billableKm: number;
  basePriceCents: number;
  mileageCents: number;
  weightCents: number;
  nightCents: number;
  totalCents: number;
  platformFeeCents: number;
  riderIncomeCents: number;
  nightApplied: boolean;
}

export interface AddressSnapshot {
  id?: number;
  name: string;
  phone: string;
  address: string;
  lng: number;
  lat: number;
}

export interface QuoteResult {
  pickup: AddressSnapshot;
  delivery: AddressSnapshot;
  pricing: PricingBreakdown;
  discountCents: number;
  payableCents: number;
  coupon: Coupon | null;
}

export interface OrderRider {
  id: number;
  name: string;
  rating: number;
  ratingCount: number;
  completedOrders: number;
  phone: string;
  phoneMasked: string;
}

export interface OrderItem {
  id: number;
  orderNo: string;
  status: string;
  itemType: string;
  weightKg: number;
  remark: string | null;
  pickup: AddressSnapshot;
  delivery: AddressSnapshot;
  distanceM: number;
  pricing: PricingBreakdown;
  grossTotalCents: number;
  discountCents: number;
  coupon: { id: number; couponNo: string | null; amountCents: number } | null;
  totalCents: number;
  payDeadline: string;
  expectedPickupAt: string;
  acceptedAt: string | null;
  arrivedAt: string | null;
  pickedAt: string | null;
  deliveredAt: string | null;
  completedAt: string | null;
  pickupPhoto: string | null;
  deliveryPhoto: string | null;
  deliveryNote: string | null;
  grabRadiusM: number;
  expandCount: number;
  rider: OrderRider | null;
  latestTrack?: { lng: number; lat: number; reportedAt: string } | null;
  cancelReason: string | null;
  cancelBy: string | null;
  createdAt: string;
}

export interface OrderRefund {
  refundNo: string;
  amountCents: number;
  reason: string;
  status: string;
  refundedAt: string;
}

export interface OrderReview {
  rating: number;
  tags: string[];
  content: string | null;
  createdAt: string;
}

export interface OrderAppeal {
  ticketNo: string;
  status: string;
  description: string;
  images: string[];
  result: 'refund' | 'reject' | 'compensation' | null;
  resultRemark: string | null;
  createdAt: string;
  closedAt: string | null;
}

export interface OrderDetail extends Omit<OrderItem, 'coupon'> {
  refund: OrderRefund | null;
  review: OrderReview | null;
  appeal: OrderAppeal | null;
  coupon: Coupon | null;
  canReview: boolean;
  canAppeal: boolean;
  statusLogs: {
    fromStatus: string;
    toStatus: string;
    operatorType: string;
    remark: string | null;
    createdAt: string;
  }[];
}

export interface CreateOrderPayload extends QuoteInput {
  itemType: string;
  remark?: string | null;
}

export function quoteOrder(payload: QuoteInput) {
  return request<QuoteResult>('/api/orders/quote', { method: 'POST', data: payload });
}

export function createOrder(payload: CreateOrderPayload) {
  return request<OrderItem>('/api/orders', { method: 'POST', data: payload });
}

export function listOrders(params: { status?: string; page: number; pageSize: number }) {
  const query = Object.entries(params)
    .filter(([, value]) => value !== undefined && value !== '')
    .map(([key, value]) => `${key}=${encodeURIComponent(String(value))}`)
    .join('&');

  return request<{
    list: OrderItem[];
    total: number;
    page: number;
    pageSize: number;
  }>(`/api/orders?${query}`);
}

export function getOrderDetail(id: number) {
  return request<OrderDetail>(`/api/orders/${id}`);
}

export function cancelOrder(id: number, reason?: string) {
  return request<OrderItem>(`/api/orders/${id}/cancel`, {
    method: 'POST',
    data: { reason },
  });
}

export function confirmReceipt(id: number) {
  return request<OrderDetail>(`/api/orders/${id}/confirm`, { method: 'POST', data: {} });
}

export function getOrderTrack(id: number) {
  return request<{
    rider: OrderRider | null;
    latest: { lng: number; lat: number; reportedAt: string } | null;
    points: { lng: number; lat: number; reportedAt: string }[];
  }>(`/api/orders/${id}/track`);
}

export interface AppealPayload {
  type: string;
  description: string;
  images: string[];
}

export function createAppeal(id: number, payload: AppealPayload) {
  return request<{ ticketNo: string; status: string }>(`/api/orders/${id}/appeal`, {
    method: 'POST',
    data: payload,
  });
}
