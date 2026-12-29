const { DataTypes, Sequelize } = require('sequelize');

module.exports = {
  async up(queryInterface) {
    await queryInterface.createTable(
      'rider_violations',
      {
        id: { type: DataTypes.BIGINT.UNSIGNED, autoIncrement: true, primaryKey: true },
        rider_id: {
          type: DataTypes.BIGINT.UNSIGNED,
          allowNull: false,
          references: { model: 'riders', key: 'id' },
        },
        order_id: {
          type: DataTypes.BIGINT.UNSIGNED,
          allowNull: true,
          references: { model: 'orders', key: 'id' },
        },
        type: { type: DataTypes.STRING(24), allowNull: false },
        source: { type: DataTypes.STRING(16), allowNull: false, defaultValue: 'system' },
        action: { type: DataTypes.STRING(16), allowNull: false, defaultValue: 'record' },
        description: { type: DataTypes.STRING(200), allowNull: false },
        days: { type: DataTypes.INTEGER, allowNull: true },
        expire_at: { type: DataTypes.DATE, allowNull: true },
        operator_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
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

    await queryInterface.addIndex('rider_violations', ['rider_id', 'created_at'], {
      name: 'idx_violation_rider',
    });
    await queryInterface.addIndex('rider_violations', ['order_id'], {
      name: 'idx_violation_order',
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('rider_violations');
  },
};
