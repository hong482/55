import { Model, InferAttributes, InferCreationAttributes, CreationOptional, DataTypes } from 'sequelize';
import { sequelize } from '../db';

export class Compensation extends Model<
  InferAttributes<Compensation>,
  InferCreationAttributes<Compensation>
> {
  declare id: CreationOptional<number>;
  declare couponNo: string;
  declare userId: number;
  declare amountCents: number;
  declare sourceTicketId: number | null;
  declare orderId: number | null;
  declare issuedBy: number | null;
  declare issuedRole: CreationOptional<string>;
  declare remark: string | null;
  declare status: CreationOptional<string>;
  declare expireAt: Date;
  declare usedAt: Date | null;
  declare usedOrderId: number | null;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;
}

Compensation.init(
  {
    id: { type: DataTypes.BIGINT.UNSIGNED, autoIncrement: true, primaryKey: true },
    couponNo: { type: DataTypes.STRING(32), allowNull: false },
    userId: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    amountCents: { type: DataTypes.INTEGER, allowNull: false },
    sourceTicketId: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    orderId: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    issuedBy: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    issuedRole: { type: DataTypes.STRING(16), allowNull: false, defaultValue: 'cs' },
    remark: { type: DataTypes.STRING(200), allowNull: true },
    status: { type: DataTypes.STRING(16), allowNull: false, defaultValue: 'unused' },
    expireAt: { type: DataTypes.DATE, allowNull: false },
    usedAt: { type: DataTypes.DATE, allowNull: true },
    usedOrderId: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    createdAt: DataTypes.DATE,
    updatedAt: DataTypes.DATE,
  },
  {
    sequelize,
    tableName: 'compensations',
    indexes: [
      { unique: true, name: 'uk_coupon_no', fields: ['coupon_no'] },
      { name: 'idx_comp_user', fields: ['user_id', 'status', 'expire_at'] },
      { name: 'idx_comp_ticket', fields: ['source_ticket_id'] },
      { name: 'idx_comp_order', fields: ['order_id'] },
      { name: 'idx_comp_used_order', fields: ['used_order_id'] },
    ],
  },
);
