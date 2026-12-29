import { Model, InferAttributes, InferCreationAttributes, CreationOptional, DataTypes } from 'sequelize';
import { sequelize } from '../db';

export class WorkbenchAccount extends Model<
  InferAttributes<WorkbenchAccount>,
  InferCreationAttributes<WorkbenchAccount>
> {
  declare id: CreationOptional<number>;
  declare username: string;
  declare passwordHash: string;
  declare role: 'cs' | 'admin';
  declare displayName: string;
  declare status: CreationOptional<'active' | 'disabled'>;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;
}

WorkbenchAccount.init(
  {
    id: { type: DataTypes.BIGINT.UNSIGNED, autoIncrement: true, primaryKey: true },
    username: { type: DataTypes.STRING(32), allowNull: false },
    passwordHash: { type: DataTypes.STRING(100), allowNull: false },
    role: { type: DataTypes.STRING(16), allowNull: false },
    displayName: { type: DataTypes.STRING(32), allowNull: false },
    status: { type: DataTypes.STRING(16), allowNull: false, defaultValue: 'active' },
    createdAt: DataTypes.DATE,
    updatedAt: DataTypes.DATE,
  },
  {
    sequelize,
    tableName: 'workbench_accounts',
    indexes: [{ unique: true, name: 'uk_username', fields: ['username'] }],
  },
);
