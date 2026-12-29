import { request } from './request';

export type AddressTag = 'home' | 'school' | 'company';

export interface AddressItem {
  id: number;
  contactName: string;
  contactPhone: string;
  region: string;
  detail: string;
  houseNo: string | null;
  lng: number;
  lat: number;
  tag: AddressTag;
  isDefault: boolean;
  createdAt: string;
}

export interface AddressPayload {
  contactName: string;
  contactPhone: string;
  region: string;
  detail: string;
  houseNo?: string | null;
  lng: number;
  lat: number;
  tag: AddressTag;
  isDefault: boolean;
}

export function listAddresses() {
  return request<AddressItem[]>('/api/addresses');
}

export function createAddress(payload: AddressPayload) {
  return request<AddressItem>('/api/addresses', { method: 'POST', data: payload });
}

export function updateAddress(id: number, payload: AddressPayload) {
  return request<AddressItem>(`/api/addresses/${id}`, { method: 'PUT', data: payload });
}

export function deleteAddress(id: number) {
  return request<{ id: number }>(`/api/addresses/${id}`, { method: 'DELETE' });
}
