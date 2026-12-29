import { Model, InferAttributes, InferCreationAttributes, CreationOptional, DataTypes } from 'sequelize';
import { sequelize } from '../db';

export class WorkbenchLog extends Model<
  InferAttributes<WorkbenchLog>,
  InferCreationAttributes<WorkbenchLog>
> {
  declare id: CreationOptional<number>;
  declare accountId: number;
  declare role: 'cs' | 'admin';
  declare action: string;
  declare targetType: string;
  declare targetId: number;
  declare detail: Record<string, unknown> | null;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;
}

WorkbenchLog.init(
  {
    id: { type: DataTypes.BIGINT.UNSIGNED, autoIncrement: true, primaryKey: true },
    accountId: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    role: { type: DataTypes.STRING(16), allowNull: false },
    action: { type: DataTypes.STRING(48), allowNull: false },
    targetType: { type: DataTypes.STRING(24), allowNull: false },
    targetId: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    detail: { type: DataTypes.JSON, allowNull: true },
    createdAt: DataTypes.DATE,
    updatedAt: DataTypes.DATE,
  },
  {
    sequelize,
    tableName: 'workbench_logs',
    indexes: [
      { name: 'idx_log_account', fields: ['account_id', 'created_at'] },
      { name: 'idx_log_target', fields: ['target_type', 'target_id'] },
    ],
  },
);
