import { request } from './request';

export interface PaymentInfo {
  paymentNo: string;
  orderId: number;
  amountCents: number;
  provider: string;
  status: string;
  paidAt: string | null;
  payload: Record<string, unknown>;
}

export function createPayment(orderId: number, idempotencyKey: string) {
  return request<PaymentInfo>('/api/payments', {
    method: 'POST',
    data: { orderId, idempotencyKey },
  });
}

export function confirmMockPayment(paymentNo: string) {
  return request<{
    paymentNo: string;
    status: string;
    orderStatus: string;
    paidAt: string;
  }>(`/api/payments/${paymentNo}/mock-confirm`, { method: 'POST', data: {} });
}
