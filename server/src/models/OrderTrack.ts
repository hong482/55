import { Model, InferAttributes, InferCreationAttributes, CreationOptional, DataTypes } from 'sequelize';
import { sequelize } from '../db';

export class OrderTrack extends Model<InferAttributes<OrderTrack>, InferCreationAttributes<OrderTrack>> {
  declare id: CreationOptional<number>;
  declare orderId: number;
  declare riderId: number;
  declare lng: number;
  declare lat: number;
  declare reportedAt: Date;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;
}

OrderTrack.init(
  {
    id: { type: DataTypes.BIGINT.UNSIGNED, autoIncrement: true, primaryKey: true },
    orderId: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    riderId: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    lng: { type: DataTypes.DECIMAL(10, 6), allowNull: false },
    lat: { type: DataTypes.DECIMAL(10, 6), allowNull: false },
    reportedAt: { type: DataTypes.DATE, allowNull: false },
    createdAt: DataTypes.DATE,
    updatedAt: DataTypes.DATE,
  },
  {
    sequelize,
    tableName: 'order_tracks',
    indexes: [
      { name: 'idx_track_order', fields: ['order_id', 'reported_at'] },
      { name: 'idx_track_rider', fields: ['rider_id', 'reported_at'] },
    ],
  },
);
