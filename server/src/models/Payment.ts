import { Model, InferAttributes, InferCreationAttributes, CreationOptional, DataTypes } from 'sequelize';
import { sequelize } from '../db';

export class Payment extends Model<InferAttributes<Payment>, InferCreationAttributes<Payment>> {
  declare id: CreationOptional<number>;
  declare paymentNo: string;
  declare orderId: number;
  declare userId: number;
  declare provider: string;
  declare amountCents: number;
  declare status: string;
  declare providerTradeNo: string | null;
  declare idempotencyKey: string;
  declare paidAt: Date | null;
  declare rawPayload: Record<string, unknown> | null;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;
}

Payment.init(
  {
    id: { type: DataTypes.BIGINT.UNSIGNED, autoIncrement: true, primaryKey: true },
    paymentNo: { type: DataTypes.STRING(32), allowNull: false },
    orderId: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    userId: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    provider: { type: DataTypes.STRING(16), allowNull: false, defaultValue: 'mock' },
    amountCents: { type: DataTypes.INTEGER, allowNull: false },
    status: { type: DataTypes.STRING(16), allowNull: false, defaultValue: 'pending' },
    providerTradeNo: { type: DataTypes.STRING(64), allowNull: true },
    idempotencyKey: { type: DataTypes.STRING(64), allowNull: false },
    paidAt: { type: DataTypes.DATE, allowNull: true },
    rawPayload: { type: DataTypes.JSON, allowNull: true },
    createdAt: DataTypes.DATE,
    updatedAt: DataTypes.DATE,
  },
  {
    sequelize,
    tableName: 'payments',
    indexes: [
      { unique: true, name: 'uk_payment_no', fields: ['payment_no'] },
      { unique: true, name: 'uk_idem', fields: ['idempotency_key'] },
      { name: 'idx_order', fields: ['order_id', 'status'] },
    ],
  },
);
