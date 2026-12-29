import { Model, InferAttributes, InferCreationAttributes, CreationOptional, DataTypes } from 'sequelize';
import { sequelize } from '../db';

export class Order extends Model<InferAttributes<Order>, InferCreationAttributes<Order>> {
  declare id: CreationOptional<number>;
  declare orderNo: string;
  declare userId: number;
  declare riderId: number | null;
  declare itemType: string;
  declare weightKg: string;
  declare pickupName: string;
  declare pickupPhone: string;
  declare pickupAddress: string;
  declare pickupLng: number;
  declare pickupLat: number;
  declare deliveryName: string;
  declare deliveryPhone: string;
  declare deliveryAddress: string;
  declare deliveryLng: number;
  declare deliveryLat: number;
  declare distanceM: number;
  declare pricingSnapshot: Record<string, unknown>;
  declare totalCents: number;
  declare discountCents: CreationOptional<number>;
  declare couponId: number | null;
  declare platformFeeCents: number;
  declare riderIncomeCents: number;
  declare status: string;
  declare expectedPickupAt: Date;
  declare remark: string | null;
  declare payDeadline: Date;
  declare acceptedAt: Date | null;
  declare pickedAt: Date | null;
  declare deliveredAt: Date | null;
  declare completedAt: Date | null;
  declare cancelReason: string | null;
  declare cancelBy: string | null;
  declare grabRadiusM: CreationOptional<number>;
  declare expandCount: CreationOptional<number>;
  declare lastExpandAt: Date | null;
  declare poolAt: Date | null;
  declare arrivedAt: Date | null;
  declare pickupCode: string | null;
  declare pickupPhoto: string | null;
  declare deliveryPhoto: string | null;
  declare deliveryNote: string | null;
  declare version: CreationOptional<number>;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;
}

Order.init(
  {
    id: { type: DataTypes.BIGINT.UNSIGNED, autoIncrement: true, primaryKey: true },
    orderNo: { type: DataTypes.STRING(32), allowNull: false },
    userId: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    riderId: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    itemType: { type: DataTypes.STRING(16), allowNull: false },
    weightKg: { type: DataTypes.DECIMAL(5, 2), allowNull: false },
    pickupName: { type: DataTypes.STRING(32), allowNull: false },
    pickupPhone: { type: DataTypes.STRING(20), allowNull: false },
    pickupAddress: { type: DataTypes.STRING(255), allowNull: false },
    pickupLng: { type: DataTypes.DECIMAL(10, 6), allowNull: false },
    pickupLat: { type: DataTypes.DECIMAL(10, 6), allowNull: false },
    deliveryName: { type: DataTypes.STRING(32), allowNull: false },
    deliveryPhone: { type: DataTypes.STRING(20), allowNull: false },
    deliveryAddress: { type: DataTypes.STRING(255), allowNull: false },
    deliveryLng: { type: DataTypes.DECIMAL(10, 6), allowNull: false },
    deliveryLat: { type: DataTypes.DECIMAL(10, 6), allowNull: false },
    distanceM: { type: DataTypes.INTEGER, allowNull: false },
    pricingSnapshot: { type: DataTypes.JSON, allowNull: false },
    totalCents: { type: DataTypes.INTEGER, allowNull: false },
    discountCents: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    couponId: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    platformFeeCents: { type: DataTypes.INTEGER, allowNull: false },
    riderIncomeCents: { type: DataTypes.INTEGER, allowNull: false },
    status: { type: DataTypes.STRING(24), allowNull: false },
    expectedPickupAt: { type: DataTypes.DATE, allowNull: false },
    remark: { type: DataTypes.STRING(200), allowNull: true },
    payDeadline: { type: DataTypes.DATE, allowNull: false },
    acceptedAt: { type: DataTypes.DATE, allowNull: true },
    pickedAt: { type: DataTypes.DATE, allowNull: true },
    deliveredAt: { type: DataTypes.DATE, allowNull: true },
    completedAt: { type: DataTypes.DATE, allowNull: true },
    cancelReason: { type: DataTypes.STRING(200), allowNull: true },
    cancelBy: { type: DataTypes.STRING(16), allowNull: true },
    grabRadiusM: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 3000 },
    expandCount: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    lastExpandAt: { type: DataTypes.DATE, allowNull: true },
    poolAt: { type: DataTypes.DATE, allowNull: true },
    arrivedAt: { type: DataTypes.DATE, allowNull: true },
    pickupCode: { type: DataTypes.STRING(32), allowNull: true },
    pickupPhoto: { type: DataTypes.STRING(255), allowNull: true },
    deliveryPhoto: { type: DataTypes.STRING(255), allowNull: true },
    deliveryNote: { type: DataTypes.STRING(200), allowNull: true },
    version: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    createdAt: DataTypes.DATE,
    updatedAt: DataTypes.DATE,
  },
  {
    sequelize,
    tableName: 'orders',
    indexes: [
      { unique: true, name: 'uk_order_no', fields: ['order_no'] },
      { name: 'idx_user_status', fields: ['user_id', 'status', 'created_at'] },
      { name: 'idx_rider_status', fields: ['rider_id', 'status', 'created_at'] },
      { name: 'idx_pool', fields: ['status', 'created_at'] },
      { name: 'idx_geo', fields: ['status', 'pickup_lat', 'pickup_lng'] },
      { name: 'idx_pay_deadline', fields: ['status', 'pay_deadline'] },
      { name: 'idx_pool_at', fields: ['status', 'pool_at'] },
      { name: 'idx_order_coupon', fields: ['coupon_id'] },
    ],
  },
);
