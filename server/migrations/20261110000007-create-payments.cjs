const { DataTypes, Sequelize } = require('sequelize');

module.exports = {
  async up(queryInterface) {
    await queryInterface.createTable(
      'payments',
      {
        id: { type: DataTypes.BIGINT.UNSIGNED, autoIncrement: true, primaryKey: true },
        payment_no: { type: DataTypes.STRING(32), allowNull: false },
        order_id: {
          type: DataTypes.BIGINT.UNSIGNED,
          allowNull: false,
          references: { model: 'orders', key: 'id' },
        },
        user_id: {
          type: DataTypes.BIGINT.UNSIGNED,
          allowNull: false,
          references: { model: 'users', key: 'id' },
        },
        provider: { type: DataTypes.STRING(16), allowNull: false, defaultValue: 'mock' },
        amount_cents: { type: DataTypes.INTEGER, allowNull: false },
        status: { type: DataTypes.STRING(16), allowNull: false, defaultValue: 'pending' },
        provider_trade_no: { type: DataTypes.STRING(64), allowNull: true },
        idempotency_key: { type: DataTypes.STRING(64), allowNull: false },
        paid_at: { type: DataTypes.DATE, allowNull: true },
        raw_payload: { type: DataTypes.JSON, allowNull: true },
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

    await queryInterface.addIndex('payments', ['payment_no'], {
      unique: true,
      name: 'uk_payment_no',
    });
    await queryInterface.addIndex('payments', ['idempotency_key'], {
      unique: true,
      name: 'uk_idem',
    });
    await queryInterface.addIndex('payments', ['order_id', 'status'], {
      name: 'idx_order',
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('payments');
  },
};
