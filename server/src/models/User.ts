import { Model, InferAttributes, InferCreationAttributes, CreationOptional, DataTypes } from 'sequelize';
import { sequelize } from '../db';

export class User extends Model<InferAttributes<User>, InferCreationAttributes<User>> {
  declare id: CreationOptional<number>;
  declare platform: string;
  declare openid: string;
  declare unionid: string | null;
  declare phone: string | null;
  declare passwordHash: string | null;
  declare nickname: string | null;
  declare avatarUrl: string | null;
  declare status: CreationOptional<'normal' | 'banned' | 'deleted'>;
  declare bannedUntil: Date | null;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;
}

User.init(
  {
    id: { type: DataTypes.BIGINT.UNSIGNED, autoIncrement: true, primaryKey: true },
    platform: { type: DataTypes.STRING(16), allowNull: false },
    openid: { type: DataTypes.STRING(64), allowNull: false },
    unionid: { type: DataTypes.STRING(64), allowNull: true },
    phone: { type: DataTypes.STRING(20), allowNull: true },
    passwordHash: { type: DataTypes.STRING(100), allowNull: true, field: 'password_hash' },
    nickname: { type: DataTypes.STRING(64), allowNull: true },
    avatarUrl: { type: DataTypes.STRING(512), allowNull: true },
    status: { type: DataTypes.STRING(16), allowNull: false, defaultValue: 'normal' },
    bannedUntil: { type: DataTypes.DATE, allowNull: true },
    createdAt: DataTypes.DATE,
    updatedAt: DataTypes.DATE,
  },
  {
    sequelize,
    tableName: 'users',
    indexes: [
      { unique: true, name: 'uk_platform_openid', fields: ['platform', 'openid'] },
      { name: 'idx_unionid', fields: ['unionid'] },
      { name: 'idx_phone', fields: ['phone'] },
    ],
  },
);
