import { Model, InferAttributes, InferCreationAttributes, CreationOptional, DataTypes } from 'sequelize';
import { sequelize } from '../db';

export class Address extends Model<InferAttributes<Address>, InferCreationAttributes<Address>> {
  declare id: CreationOptional<number>;
  declare userId: number;
  declare contactName: string;
  declare contactPhone: string;
  declare region: string;
  declare detail: string;
  declare houseNo: string | null;
  declare lng: number;
  declare lat: number;
  declare tag: CreationOptional<'home' | 'school' | 'company'>;
  declare isDefault: CreationOptional<boolean>;
  declare deletedAt: Date | null;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;
}

Address.init(
  {
    id: { type: DataTypes.BIGINT.UNSIGNED, autoIncrement: true, primaryKey: true },
    userId: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    contactName: { type: DataTypes.STRING(32), allowNull: false },
    contactPhone: { type: DataTypes.STRING(20), allowNull: false },
    region: { type: DataTypes.STRING(128), allowNull: false },
    detail: { type: DataTypes.STRING(255), allowNull: false },
    houseNo: { type: DataTypes.STRING(64), allowNull: true },
    lng: { type: DataTypes.DECIMAL(10, 6), allowNull: false },
    lat: { type: DataTypes.DECIMAL(10, 6), allowNull: false },
    tag: { type: DataTypes.STRING(16), allowNull: false, defaultValue: 'home' },
    isDefault: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    deletedAt: { type: DataTypes.DATE, allowNull: true },
    createdAt: DataTypes.DATE,
    updatedAt: DataTypes.DATE,
  },
  {
    sequelize,
    tableName: 'addresses',
    indexes: [{ name: 'idx_user', fields: ['user_id', 'deleted_at'] }],
  },
);
