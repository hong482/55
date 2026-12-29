import { Model, InferAttributes, InferCreationAttributes, CreationOptional, DataTypes } from 'sequelize';
import { sequelize } from '../db';

export class Rider extends Model<InferAttributes<Rider>, InferCreationAttributes<Rider>> {
  declare id: CreationOptional<number>;
  declare userId: number;
  declare realName: string;
  declare phone: string;
  declare certStatus: CreationOptional<'pending' | 'approved' | 'rejected'>;
  declare rating: CreationOptional<number>;
  declare ratingCount: CreationOptional<number>;
  declare completedOrders: CreationOptional<number>;
  declare activeOrders: CreationOptional<number>;
  declare acceptEnabled: CreationOptional<boolean>;
  declare bannedUntil: Date | null;
  declare cancelCountToday: CreationOptional<number>;
  declare cancelCountDate: string | null;
  declare lastLng: number | null;
  declare lastLat: number | null;
  declare lastLocatedAt: Date | null;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;
}

Rider.init(
  {
    id: { type: DataTypes.BIGINT.UNSIGNED, autoIncrement: true, primaryKey: true },
    userId: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    realName: { type: DataTypes.STRING(32), allowNull: false },
    phone: { type: DataTypes.STRING(20), allowNull: false },
    certStatus: { type: DataTypes.STRING(16), allowNull: false, defaultValue: 'pending' },
    rating: { type: DataTypes.DECIMAL(2, 1), allowNull: false, defaultValue: 5.0 },
    ratingCount: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    completedOrders: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    activeOrders: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    acceptEnabled: { type: DataTypes.TINYINT, allowNull: false, defaultValue: 0 },
    bannedUntil: { type: DataTypes.DATE, allowNull: true },
    cancelCountToday: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    cancelCountDate: { type: DataTypes.DATEONLY, allowNull: true },
    lastLng: { type: DataTypes.DECIMAL(10, 6), allowNull: true },
    lastLat: { type: DataTypes.DECIMAL(10, 6), allowNull: true },
    lastLocatedAt: { type: DataTypes.DATE, allowNull: true },
    createdAt: DataTypes.DATE,
    updatedAt: DataTypes.DATE,
  },
  {
    sequelize,
    tableName: 'riders',
    indexes: [
      { unique: true, name: 'uk_rider_user', fields: ['user_id'] },
      { name: 'idx_cert_status', fields: ['cert_status'] },
      { name: 'idx_accept', fields: ['accept_enabled', 'banned_until'] },
    ],
  },
);
