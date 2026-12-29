import { Model, InferAttributes, InferCreationAttributes, CreationOptional, DataTypes } from 'sequelize';
import { sequelize } from '../db';

export interface WeightRule {
  maxKg?: number;
  feeCents?: number;
  overKg?: number;
  stepKg?: number;
  stepFeeCents?: number;
}

export class PricingConfig extends Model<
  InferAttributes<PricingConfig>,
  InferCreationAttributes<PricingConfig>
> {
  declare id: CreationOptional<number>;
  declare cityCode: string;
  declare basePriceCents: number;
  declare baseDistanceM: number;
  declare perKmCents: number;
  declare roadFactor: number;
  declare weightRules: WeightRule[];
  declare nightFeeCents: number;
  declare nightStart: string;
  declare nightEnd: string;
  declare maxAmountCents: number;
  declare serviceRadiusM: number;
  declare grabRadiusM: number;
  declare platformFeeRate: number;
  declare minRating: number;
  declare isActive: boolean;
  declare versionNo: CreationOptional<number>;
  declare changeReason: string | null;
  declare createdBy: number | null;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;
}

PricingConfig.init(
  {
    id: { type: DataTypes.BIGINT.UNSIGNED, autoIncrement: true, primaryKey: true },
    cityCode: { type: DataTypes.STRING(16), allowNull: false },
    basePriceCents: { type: DataTypes.INTEGER, allowNull: false },
    baseDistanceM: { type: DataTypes.INTEGER, allowNull: false },
    perKmCents: { type: DataTypes.INTEGER, allowNull: false },
    roadFactor: { type: DataTypes.DECIMAL(3, 2), allowNull: false },
    weightRules: { type: DataTypes.JSON, allowNull: false },
    nightFeeCents: { type: DataTypes.INTEGER, allowNull: false },
    nightStart: { type: DataTypes.STRING(5), allowNull: false },
    nightEnd: { type: DataTypes.STRING(5), allowNull: false },
    maxAmountCents: { type: DataTypes.INTEGER, allowNull: false },
    serviceRadiusM: { type: DataTypes.INTEGER, allowNull: false },
    grabRadiusM: { type: DataTypes.INTEGER, allowNull: false },
    platformFeeRate: { type: DataTypes.DECIMAL(4, 3), allowNull: false },
    minRating: { type: DataTypes.DECIMAL(2, 1), allowNull: false },
    isActive: { type: DataTypes.BOOLEAN, allowNull: false },
    versionNo: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 1 },
    changeReason: { type: DataTypes.STRING(200), allowNull: true },
    createdBy: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    createdAt: DataTypes.DATE,
    updatedAt: DataTypes.DATE,
  },
  {
    sequelize,
    tableName: 'pricing_configs',
    indexes: [
      { name: 'idx_city_active', fields: ['city_code', 'is_active'] },
      { name: 'idx_city_version', fields: ['city_code', 'version_no'] },
    ],
  },
);
