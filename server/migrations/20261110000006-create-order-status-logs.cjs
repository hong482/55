const { DataTypes, Sequelize } = require('sequelize');

module.exports = {
  async up(queryInterface) {
    await queryInterface.createTable(
      'order_status_logs',
      {
        id: { type: DataTypes.BIGINT.UNSIGNED, autoIncrement: true, primaryKey: true },
        order_id: {
          type: DataTypes.BIGINT.UNSIGNED,
          allowNull: false,
          references: { model: 'orders', key: 'id' },
          onDelete: 'CASCADE',
        },
        from_status: { type: DataTypes.STRING(24), allowNull: false },
        to_status: { type: DataTypes.STRING(24), allowNull: false },
        operator_type: { type: DataTypes.STRING(16), allowNull: false },
        operator_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
        remark: { type: DataTypes.STRING(200), allowNull: true },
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

    await queryInterface.addIndex('order_status_logs', ['order_id', 'created_at'], {
      name: 'idx_order',
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('order_status_logs');
  },
};
