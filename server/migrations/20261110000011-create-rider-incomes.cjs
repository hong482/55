const { DataTypes, Sequelize } = require('sequelize');

module.exports = {
  async up(queryInterface) {
    await queryInterface.createTable(
      'rider_incomes',
      {
        id: { type: DataTypes.BIGINT.UNSIGNED, autoIncrement: true, primaryKey: true },
        rider_id: {
          type: DataTypes.BIGINT.UNSIGNED,
          allowNull: false,
          references: { model: 'riders', key: 'id' },
        },
        order_id: {
          type: DataTypes.BIGINT.UNSIGNED,
          allowNull: false,
          references: { model: 'orders', key: 'id' },
        },
        amount_cents: { type: DataTypes.INTEGER, allowNull: false },
        platform_fee_cents: { type: DataTypes.INTEGER, allowNull: false },
        settled_at: { type: DataTypes.DATE, allowNull: false },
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

    await queryInterface.addIndex('rider_incomes', ['order_id'], {
      unique: true,
      name: 'uk_income_order',
    });
    await queryInterface.addIndex('rider_incomes', ['rider_id', 'settled_at'], {
      name: 'idx_income_rider',
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('rider_incomes');
  },
};
