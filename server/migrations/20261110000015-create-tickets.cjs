const { DataTypes, Sequelize } = require('sequelize');

module.exports = {
  async up(queryInterface) {
    await queryInterface.createTable(
      'tickets',
      {
        id: { type: DataTypes.BIGINT.UNSIGNED, autoIncrement: true, primaryKey: true },
        ticket_no: { type: DataTypes.STRING(32), allowNull: false },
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
        rider_id: {
          type: DataTypes.BIGINT.UNSIGNED,
          allowNull: true,
          references: { model: 'riders', key: 'id' },
        },
        type: { type: DataTypes.STRING(16), allowNull: false },
        source: { type: DataTypes.STRING(16), allowNull: false },
        description: { type: DataTypes.TEXT, allowNull: false },
        images: { type: DataTypes.JSON, allowNull: true },
        status: { type: DataTypes.STRING(16), allowNull: false, defaultValue: 'open' },
        assignee_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
        result: { type: DataTypes.STRING(16), allowNull: true },
        result_remark: { type: DataTypes.STRING(200), allowNull: true },
        prev_order_status: { type: DataTypes.STRING(24), allowNull: true },
        first_response_at: { type: DataTypes.DATE, allowNull: true },
        closed_at: { type: DataTypes.DATE, allowNull: true },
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

    await queryInterface.addIndex('tickets', ['ticket_no'], { unique: true, name: 'uk_ticket_no' });
    await queryInterface.addIndex('tickets', ['status', 'created_at'], {
      name: 'idx_ticket_status',
    });
    await queryInterface.addIndex('tickets', ['order_id'], { name: 'idx_ticket_order' });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('tickets');
  },
};
