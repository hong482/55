import { Model, InferAttributes, InferCreationAttributes, CreationOptional, DataTypes } from 'sequelize';
import { sequelize } from '../db';

export class RiderCertification extends Model<
  InferAttributes<RiderCertification>,
  InferCreationAttributes<RiderCertification>
> {
  declare id: CreationOptional<number>;
  declare riderId: number;
  declare realName: string;
  declare idCardNo: string;
  declare idCardFront: string;
  declare idCardBack: string;
  declare serviceArea: string;
  declare status: CreationOptional<'pending' | 'approved' | 'rejected'>;
  declare rejectReason: string | null;
  declare reviewedBy: number | null;
  declare reviewedAt: Date | null;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;
}

RiderCertification.init(
  {
    id: { type: DataTypes.BIGINT.UNSIGNED, autoIncrement: true, primaryKey: true },
    riderId: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    realName: { type: DataTypes.STRING(32), allowNull: false },
    idCardNo: { type: DataTypes.STRING(32), allowNull: false },
    idCardFront: { type: DataTypes.STRING(512), allowNull: false },
    idCardBack: { type: DataTypes.STRING(512), allowNull: false },
    serviceArea: { type: DataTypes.STRING(64), allowNull: false },
    status: { type: DataTypes.STRING(16), allowNull: false, defaultValue: 'pending' },
    rejectReason: { type: DataTypes.STRING(200), allowNull: true },
    reviewedBy: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    reviewedAt: { type: DataTypes.DATE, allowNull: true },
    createdAt: DataTypes.DATE,
    updatedAt: DataTypes.DATE,
  },
  {
    sequelize,
    tableName: 'rider_certifications',
    indexes: [
      { name: 'idx_rider_cert', fields: ['rider_id', 'created_at'] },
      { name: 'idx_cert_status', fields: ['status', 'created_at'] },
    ],
  },
);
