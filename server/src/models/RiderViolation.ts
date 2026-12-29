import { Model, InferAttributes, InferCreationAttributes, CreationOptional, DataTypes } from 'sequelize';
import { sequelize } from '../db';

export class RiderViolation extends Model<
  InferAttributes<RiderViolation>,
  InferCreationAttributes<RiderViolation>
> {
  declare id: CreationOptional<number>;
  declare riderId: number;
  declare orderId: number | null;
  declare type: string;
  declare source: CreationOptional<string>;
  declare action: CreationOptional<string>;
  declare description: string;
  declare days: number | null;
  declare expireAt: Date | null;
  declare operatorId: number | null;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;
}

RiderViolation.init(
  {
    id: { type: DataTypes.BIGINT.UNSIGNED, autoIncrement: true, primaryKey: true },
    riderId: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    orderId: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    type: { type: DataTypes.STRING(24), allowNull: false },
    source: { type: DataTypes.STRING(16), allowNull: false, defaultValue: 'system' },
    action: { type: DataTypes.STRING(16), allowNull: false, defaultValue: 'record' },
    description: { type: DataTypes.STRING(200), allowNull: false },
    days: { type: DataTypes.INTEGER, allowNull: true },
    expireAt: { type: DataTypes.DATE, allowNull: true },
    operatorId: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    createdAt: DataTypes.DATE,
    updatedAt: DataTypes.DATE,
  },
  {
    sequelize,
    tableName: 'rider_violations',
    indexes: [
      { name: 'idx_violation_rider', fields: ['rider_id', 'created_at'] },
      { name: 'idx_violation_order', fields: ['order_id'] },
    ],
  },
);
