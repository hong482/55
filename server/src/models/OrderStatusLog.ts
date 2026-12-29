import { Model, InferAttributes, InferCreationAttributes, CreationOptional, DataTypes } from 'sequelize';
import { sequelize } from '../db';

export class OrderStatusLog extends Model<
  InferAttributes<OrderStatusLog>,
  InferCreationAttributes<OrderStatusLog>
> {
  declare id: CreationOptional<number>;
  declare orderId: number;
  declare fromStatus: string;
  declare toStatus: string;
  declare operatorType: string;
  declare operatorId: number | null;
  declare remark: string | null;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;
}

OrderStatusLog.init(
  {
    id: { type: DataTypes.BIGINT.UNSIGNED, autoIncrement: true, primaryKey: true },
    orderId: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    fromStatus: { type: DataTypes.STRING(24), allowNull: false },
    toStatus: { type: DataTypes.STRING(24), allowNull: false },
    operatorType: { type: DataTypes.STRING(16), allowNull: false },
    operatorId: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    remark: { type: DataTypes.STRING(200), allowNull: true },
    createdAt: DataTypes.DATE,
    updatedAt: DataTypes.DATE,
  },
  {
    sequelize,
    tableName: 'order_status_logs',
    indexes: [{ name: 'idx_order', fields: ['order_id', 'created_at'] }],
  },
);
