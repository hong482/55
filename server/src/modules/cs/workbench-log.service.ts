import { Transaction } from 'sequelize';
import { WorkbenchLog } from '../../models';

export interface WorkbenchLogInput {
  accountId: number;
  role: 'cs' | 'admin';
  action:
    | 'force_cancel'
    | 'refund'
    | 'arbitrate'
    | 'resolve_ticket'
    | 'pricing_update'
    | 'issue_coupon'
    | 'rider_penalty';
  targetType: 'order' | 'ticket' | 'user' | 'rider' | 'pricing';
  targetId: number;
  detail?: Record<string, unknown>;
}

export async function writeWorkbenchLog(input: WorkbenchLogInput, transaction?: Transaction) {
  return WorkbenchLog.create(
    {
      accountId: input.accountId,
      role: input.role,
      action: input.action,
      targetType: input.targetType,
      targetId: input.targetId,
      detail: input.detail ?? null,
    },
    { transaction },
  );
}
