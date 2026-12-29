import { Transaction } from 'sequelize';
import { sequelize } from '../../db';
import { Order, Payment } from '../../models';
import { ApiError } from '../../utils/ApiError';
import { generatePaymentNo } from '../../utils/bizNo';
import { applyPaymentSuccess } from '../order/order-state.service';
import { OrderStatus } from '../order/order-status';
import { getPaymentProvider } from './mock.provider';

export function toPaymentDto(payment: Payment, payload: Record<string, unknown> = {}) {
  return {
    paymentNo: payment.paymentNo,
    orderId: payment.orderId,
    amountCents: payment.amountCents,
    provider: payment.provider,
    status: payment.status,
    paidAt: payment.paidAt,
    payload,
  };
}

async function findOwnedPayment(userId: number, paymentNo: string, transaction?: Transaction) {
  const payment = await Payment.findOne({
    where: { paymentNo, userId },
    transaction,
    lock: transaction ? transaction.LOCK.UPDATE : undefined,
  });
  if (!payment) throw ApiError.notFound('支付单不存在');
  return payment;
}

export async function createPayment(userId: number, orderId: number, idempotencyKey: string) {
  const order = await Order.findOne({ where: { id: orderId, userId } });
  if (!order) throw ApiError.notFound('订单不存在');

  const existing = await Payment.findOne({ where: { idempotencyKey } });
  if (existing) {
    if (existing.userId !== userId || existing.orderId !== orderId) {
      throw ApiError.badRequest('幂等键已被使用', 40902);
    }
    return toPaymentDto(existing);
  }

  if (order.status !== OrderStatus.PENDING_PAYMENT) {
    throw ApiError.badRequest('当前订单状态不允许支付', 40016);
  }
  if (order.payDeadline.getTime() < Date.now()) {
    throw ApiError.badRequest('订单已超时关闭，请重新下单', 40011);
  }

  const provider = getPaymentProvider();
  const paymentNo = generatePaymentNo();
  const created = await getPaymentProvider().create({
    paymentNo,
    orderNo: order.orderNo,
    amountCents: order.totalCents,
    description: `同城跑腿 ${order.orderNo}`,
  });

  let payment: Payment;
  try {
    payment = await Payment.create({
      paymentNo,
      orderId: order.id,
      userId,
      provider: provider.name,
      amountCents: order.totalCents,
      status: 'pending',
      providerTradeNo: null,
      idempotencyKey,
      paidAt: null,
      rawPayload: created.payload,
    });
  } catch (err) {
    if ((err as { name?: string }).name === 'SequelizeUniqueConstraintError') {
      const duplicated = await Payment.findOne({ where: { idempotencyKey } });
      if (duplicated) return toPaymentDto(duplicated);
    }
    throw err;
  }

  return toPaymentDto(payment, created.payload);
}

export async function getPayment(userId: number, paymentNo: string) {
  const payment = await findOwnedPayment(userId, paymentNo);
  return toPaymentDto(payment);
}

export async function confirmMockPayment(userId: number, paymentNo: string) {
  return sequelize.transaction(async (transaction) => {
    const payment = await findOwnedPayment(userId, paymentNo, transaction);

    if (payment.status === 'paid') {
      const order = await Order.findByPk(payment.orderId, { transaction });
      return {
        paymentNo: payment.paymentNo,
        status: 'paid',
        orderStatus: order?.status,
        paidAt: payment.paidAt,
      };
    }

    if (payment.status !== 'pending') {
      throw ApiError.badRequest('支付单已关闭，请重新下单', 40017);
    }

    const order = await applyPaymentSuccess(payment.orderId, transaction);

    const [updated] = await Payment.update(
      {
        status: 'paid',
        paidAt: new Date(),
        providerTradeNo: `MOCK${Date.now()}`,
      },
      { where: { id: payment.id, status: 'pending' }, transaction },
    );

    if (updated === 0) {
      throw new ApiError(409, 40901, '支付状态已变更，请刷新后重试');
    }

    return {
      paymentNo: payment.paymentNo,
      status: 'paid',
      orderStatus: order.status,
      paidAt: new Date(),
    };
  });
}

/** 订单取消或超时时，关闭其未支付的支付单 */
export async function closePendingPayments(orderId: number, transaction: Transaction) {
  await Payment.update(
    { status: 'closed' },
    { where: { orderId, status: 'pending' }, transaction },
  );
}
