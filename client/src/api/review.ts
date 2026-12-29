import { request } from './request';

export interface ReviewPayload {
  orderId: number;
  rating: number;
  tags: string[];
  content?: string | null;
}

export interface ReviewResult {
  id: number;
  orderId: number;
  riderId: number;
  rating: number;
  tags: string[];
  content: string | null;
  createdAt: string;
}

export function submitReview(payload: ReviewPayload) {
  return request<ReviewResult>('/api/reviews', { method: 'POST', data: payload });
}

export function getReview(orderId: number) {
  return request<ReviewResult | null>(`/api/reviews?orderId=${orderId}`);
}
