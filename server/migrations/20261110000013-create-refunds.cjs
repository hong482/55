const { DataTypes, Sequelize } = require('sequelize');

module.exports = {
  async up(queryInterface) {
    await queryInterface.createTable(
      'refunds',
      {
        id: { type: DataTypes.BIGINT.UNSIGNED, autoIncrement: true, primaryKey: true },
        refund_no: { type: DataTypes.STRING(32), allowNull: false },
        order_id: {
          type: DataTypes.BIGINT.UNSIGNED,
          allowNull: false,
          references: { model: 'orders', key: 'id' },
        },
        payment_id: {
          type: DataTypes.BIGINT.UNSIGNED,
          allowNull: true,
          references: { model: 'payments', key: 'id' },
        },
        user_id: {
          type: DataTypes.BIGINT.UNSIGNED,
          allowNull: false,
          references: { model: 'users', key: 'id' },
        },
        amount_cents: { type: DataTypes.INTEGER, allowNull: false },
        reason: { type: DataTypes.STRING(200), allowNull: false },
        responsibility: { type: DataTypes.STRING(16), allowNull: true },
        status: { type: DataTypes.STRING(16), allowNull: false, defaultValue: 'success' },
        operator_type: { type: DataTypes.STRING(16), allowNull: false },
        operator_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
        refunded_at: { type: DataTypes.DATE, allowNull: false },
        created_at: {
          type: DataTypes.DATE,
          allowNull: false,
          defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
        },
        updated_at: {
          type: DataTypes.DATE,
          allowNull: false,
          defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
        },
      },
      { charset: 'utf8mb4', collate: 'utf8mb4_unicode_ci' },
    );

    await queryInterface.addIndex('refunds', ['refund_no'], {
      unique: true,
      name: 'uk_refund_no',
    });
    await queryInterface.addIndex('refunds', ['order_id'], {
      unique: true,
      name: 'uk_refund_order',
    });
    await queryInterface.addIndex('refunds', ['created_at'], { name: 'idx_refund_created' });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('refunds');
  },
};
