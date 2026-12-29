import { Model, InferAttributes, InferCreationAttributes, CreationOptional, DataTypes } from 'sequelize';
import { sequelize } from '../db';

/** 骑士处罚扣款记录，金额从已结算的订单收益中扣减 */
export class RiderPenalty extends Model<
  InferAttributes<RiderPenalty>,
  InferCreationAttributes<RiderPenalty>
> {
  declare id: CreationOptional<number>;
  declare riderId: number;
  declare amountCents: number;
  declare reason: string;
  declare operatorId: number | null;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;
}

RiderPenalty.init(
  {
    id: { type: DataTypes.BIGINT.UNSIGNED, autoIncrement: true, primaryKey: true },
    riderId: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    amountCents: { type: DataTypes.INTEGER, allowNull: false },
    reason: { type: DataTypes.STRING(200), allowNull: false },
    operatorId: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    createdAt: DataTypes.DATE,
    updatedAt: DataTypes.DATE,
  },
  {
    sequelize,
    tableName: 'rider_penalties',
    indexes: [{ name: 'idx_penalty_rider', fields: ['rider_id', 'created_at'] }],
  },
);
