import { randomInt } from 'crypto';

function timestamp(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return (
    `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}` +
    `${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`
  );
}

export function generateOrderNo(): string {
  return `R${timestamp()}${randomInt(100000, 1000000)}`;
}

export function generatePaymentNo(): string {
  return `P${timestamp()}${randomInt(100000, 1000000)}`;
}

export function generateRefundNo(): string {
  return `RF${timestamp()}${randomInt(100000, 1000000)}`;
}

export function generateTicketNo(): string {
  return `T${timestamp()}${randomInt(100000, 1000000)}`;
}

export function generateCouponNo(): string {
  return `CP${timestamp()}${randomInt(100000, 1000000)}`;
}
