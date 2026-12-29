export interface PaymentCreateInput {
  paymentNo: string;
  orderNo: string;
  amountCents: number;
  description: string;
}

export interface PaymentCreateResult {
  provider: string;
  payload: Record<string, unknown>;
}

export interface PaymentProvider {
  readonly name: string;
  create(input: PaymentCreateInput): Promise<PaymentCreateResult>;
}

class MockPayProvider implements PaymentProvider {
  readonly name = 'mock';

  async create(input: PaymentCreateInput): Promise<PaymentCreateResult> {
    return {
      provider: this.name,
      payload: {
        mock: true,
        paymentNo: input.paymentNo,
        amountCents: input.amountCents,
        tip: '课程实验环境，确认后直接完成支付',
      },
    };
  }
}

/** 渠道切换入口：后续接入微信支付时在此返回 WechatPayProvider */
export function getPaymentProvider(): PaymentProvider {
  return new MockPayProvider();
}
