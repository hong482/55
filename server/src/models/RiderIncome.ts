import { Model, InferAttributes, InferCreationAttributes, CreationOptional, DataTypes } from 'sequelize';
import { sequelize } from '../db';

export class RiderIncome extends Model<
  InferAttributes<RiderIncome>,
  InferCreationAttributes<RiderIncome>
> {
  declare id: CreationOptional<number>;
  declare riderId: number;
  declare orderId: number;
  declare amountCents: number;
  declare platformFeeCents: number;
  declare status: CreationOptional<'settled' | 'frozen' | 'revoked'>;
  declare settledAt: Date;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;
}

RiderIncome.init(
  {
    id: { type: DataTypes.BIGINT.UNSIGNED, autoIncrement: true, primaryKey: true },
    riderId: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    orderId: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    amountCents: { type: DataTypes.INTEGER, allowNull: false },
    platformFeeCents: { type: DataTypes.INTEGER, allowNull: false },
    status: { type: DataTypes.STRING(16), allowNull: false, defaultValue: 'settled' },
    settledAt: { type: DataTypes.DATE, allowNull: false },
    createdAt: DataTypes.DATE,
    updatedAt: DataTypes.DATE,
  },
  {
    sequelize,
    tableName: 'rider_incomes',
    indexes: [
      { unique: true, name: 'uk_income_order', fields: ['order_id'] },
      { name: 'idx_income_rider', fields: ['rider_id', 'settled_at'] },
      { name: 'idx_income_status', fields: ['status'] },
    ],
  },
);
