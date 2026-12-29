const { DataTypes, Sequelize } = require('sequelize');

module.exports = {
  async up(queryInterface) {
    await queryInterface.createTable(
      'orders',
      {
        id: { type: DataTypes.BIGINT.UNSIGNED, autoIncrement: true, primaryKey: true },
        order_no: { type: DataTypes.STRING(32), allowNull: false },
        user_id: {
          type: DataTypes.BIGINT.UNSIGNED,
          allowNull: false,
          references: { model: 'users', key: 'id' },
        },
        rider_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
        item_type: { type: DataTypes.STRING(16), allowNull: false },
        weight_kg: { type: DataTypes.DECIMAL(5, 2), allowNull: false },
        pickup_name: { type: DataTypes.STRING(32), allowNull: false },
        pickup_phone: { type: DataTypes.STRING(20), allowNull: false },
        pickup_address: { type: DataTypes.STRING(255), allowNull: false },
        pickup_lng: { type: DataTypes.DECIMAL(10, 6), allowNull: false },
        pickup_lat: { type: DataTypes.DECIMAL(10, 6), allowNull: false },
        delivery_name: { type: DataTypes.STRING(32), allowNull: false },
        delivery_phone: { type: DataTypes.STRING(20), allowNull: false },
        delivery_address: { type: DataTypes.STRING(255), allowNull: false },
        delivery_lng: { type: DataTypes.DECIMAL(10, 6), allowNull: false },
        delivery_lat: { type: DataTypes.DECIMAL(10, 6), allowNull: false },
        distance_m: { type: DataTypes.INTEGER, allowNull: false },
        pricing_snapshot: { type: DataTypes.JSON, allowNull: false },
        total_cents: { type: DataTypes.INTEGER, allowNull: false },
        platform_fee_cents: { type: DataTypes.INTEGER, allowNull: false },
        rider_income_cents: { type: DataTypes.INTEGER, allowNull: false },
        status: { type: DataTypes.STRING(24), allowNull: false },
        expected_pickup_at: { type: DataTypes.DATE, allowNull: false },
        remark: { type: DataTypes.STRING(200), allowNull: true },
        pay_deadline: { type: DataTypes.DATE, allowNull: false },
        accepted_at: { type: DataTypes.DATE, allowNull: true },
        picked_at: { type: DataTypes.DATE, allowNull: true },
        delivered_at: { type: DataTypes.DATE, allowNull: true },
        completed_at: { type: DataTypes.DATE, allowNull: true },
        cancel_reason: { type: DataTypes.STRING(200), allowNull: true },
        cancel_by: { type: DataTypes.STRING(16), allowNull: true },
        version: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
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

    await queryInterface.addIndex('orders', ['order_no'], { unique: true, name: 'uk_order_no' });
    await queryInterface.addIndex('orders', ['user_id', 'status', 'created_at'], {
      name: 'idx_user_status',
    });
    await queryInterface.addIndex('orders', ['rider_id', 'status', 'created_at'], {
      name: 'idx_rider_status',
    });
    await queryInterface.addIndex('orders', ['status', 'created_at'], { name: 'idx_pool' });
    await queryInterface.addIndex('orders', ['status', 'pickup_lat', 'pickup_lng'], {
      name: 'idx_geo',
    });
    await queryInterface.addIndex('orders', ['status', 'pay_deadline'], {
      name: 'idx_pay_deadline',
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('orders');
  },
};
