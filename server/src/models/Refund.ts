import { Model, InferAttributes, InferCreationAttributes, CreationOptional, DataTypes } from 'sequelize';
import { sequelize } from '../db';

export class Refund extends Model<InferAttributes<Refund>, InferCreationAttributes<Refund>> {
  declare id: CreationOptional<number>;
  declare refundNo: string;
  declare orderId: number;
  declare paymentId: number | null;
  declare userId: number;
  declare amountCents: number;
  declare reason: string;
  declare responsibility: string | null;
  declare status: CreationOptional<string>;
  declare operatorType: string;
  declare operatorId: number | null;
  declare refundedAt: Date;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;
}

Refund.init(
  {
    id: { type: DataTypes.BIGINT.UNSIGNED, autoIncrement: true, primaryKey: true },
    refundNo: { type: DataTypes.STRING(32), allowNull: false },
    orderId: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    paymentId: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    userId: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    amountCents: { type: DataTypes.INTEGER, allowNull: false },
    reason: { type: DataTypes.STRING(200), allowNull: false },
    responsibility: { type: DataTypes.STRING(16), allowNull: true },
    status: { type: DataTypes.STRING(16), allowNull: false, defaultValue: 'success' },
    operatorType: { type: DataTypes.STRING(16), allowNull: false },
    operatorId: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    refundedAt: { type: DataTypes.DATE, allowNull: false },
    createdAt: DataTypes.DATE,
    updatedAt: DataTypes.DATE,
  },
  {
    sequelize,
    tableName: 'refunds',
    indexes: [
      { unique: true, name: 'uk_refund_no', fields: ['refund_no'] },
      { unique: true, name: 'uk_refund_order', fields: ['order_id'] },
      { name: 'idx_refund_created', fields: ['created_at'] },
    ],
  },
);
