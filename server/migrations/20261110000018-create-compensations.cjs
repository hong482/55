const { DataTypes, Sequelize } = require('sequelize');

module.exports = {
  async up(queryInterface) {
    await queryInterface.createTable(
      'compensations',
      {
        id: { type: DataTypes.BIGINT.UNSIGNED, autoIncrement: true, primaryKey: true },
        coupon_no: { type: DataTypes.STRING(32), allowNull: false },
        user_id: {
          type: DataTypes.BIGINT.UNSIGNED,
          allowNull: false,
          references: { model: 'users', key: 'id' },
        },
        amount_cents: { type: DataTypes.INTEGER, allowNull: false },
        source_ticket_id: {
          type: DataTypes.BIGINT.UNSIGNED,
          allowNull: true,
          references: { model: 'tickets', key: 'id' },
        },
        order_id: {
          type: DataTypes.BIGINT.UNSIGNED,
          allowNull: true,
          references: { model: 'orders', key: 'id' },
        },
        issued_by: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
        issued_role: { type: DataTypes.STRING(16), allowNull: false, defaultValue: 'cs' },
        remark: { type: DataTypes.STRING(200), allowNull: true },
        status: { type: DataTypes.STRING(16), allowNull: false, defaultValue: 'unused' },
        expire_at: { type: DataTypes.DATE, allowNull: false },
        used_at: { type: DataTypes.DATE, allowNull: true },
        used_order_id: {
          type: DataTypes.BIGINT.UNSIGNED,
          allowNull: true,
          references: { model: 'orders', key: 'id' },
        },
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

    await queryInterface.addIndex('compensations', ['coupon_no'], {
      unique: true,
      name: 'uk_coupon_no',
    });
    await queryInterface.addIndex('compensations', ['user_id', 'status', 'expire_at'], {
      name: 'idx_comp_user',
    });
    await queryInterface.addIndex('compensations', ['source_ticket_id'], {
      name: 'idx_comp_ticket',
    });
    await queryInterface.addIndex('compensations', ['order_id'], { name: 'idx_comp_order' });
    await queryInterface.addIndex('compensations', ['used_order_id'], {
      name: 'idx_comp_used_order',
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('compensations');
  },
};
