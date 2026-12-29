import { Model, InferAttributes, InferCreationAttributes, CreationOptional, DataTypes } from 'sequelize';
import { sequelize } from '../db';

export class Ticket extends Model<InferAttributes<Ticket>, InferCreationAttributes<Ticket>> {
  declare id: CreationOptional<number>;
  declare ticketNo: string;
  declare orderId: number;
  declare userId: number;
  declare riderId: number | null;
  declare type: 'appeal' | 'complaint';
  declare source: 'user' | 'cs' | 'system';
  declare description: string;
  declare images: string[] | null;
  declare status: CreationOptional<'open' | 'processing' | 'resolved' | 'escalated'>;
  declare assigneeId: number | null;
  declare result: 'refund' | 'reject' | 'compensation' | null;
  declare resultRemark: string | null;
  declare prevOrderStatus: string | null;
  declare firstResponseAt: Date | null;
  declare closedAt: Date | null;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;
}

Ticket.init(
  {
    id: { type: DataTypes.BIGINT.UNSIGNED, autoIncrement: true, primaryKey: true },
    ticketNo: { type: DataTypes.STRING(32), allowNull: false },
    orderId: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    userId: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    riderId: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    type: { type: DataTypes.STRING(16), allowNull: false },
    source: { type: DataTypes.STRING(16), allowNull: false },
    description: { type: DataTypes.TEXT, allowNull: false },
    images: { type: DataTypes.JSON, allowNull: true },
    status: { type: DataTypes.STRING(16), allowNull: false, defaultValue: 'open' },
    assigneeId: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    result: { type: DataTypes.STRING(16), allowNull: true },
    resultRemark: { type: DataTypes.STRING(200), allowNull: true },
    prevOrderStatus: { type: DataTypes.STRING(24), allowNull: true },
    firstResponseAt: { type: DataTypes.DATE, allowNull: true },
    closedAt: { type: DataTypes.DATE, allowNull: true },
    createdAt: DataTypes.DATE,
    updatedAt: DataTypes.DATE,
  },
  {
    sequelize,
    tableName: 'tickets',
    indexes: [
      { unique: true, name: 'uk_ticket_no', fields: ['ticket_no'] },
      { name: 'idx_ticket_status', fields: ['status', 'created_at'] },
      { name: 'idx_ticket_order', fields: ['order_id'] },
    ],
  },
);
