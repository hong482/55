const { DataTypes } = require('sequelize');

module.exports = {
  async up(queryInterface) {
    await queryInterface.addColumn('orders', 'coupon_id', {
      type: DataTypes.BIGINT.UNSIGNED,
      allowNull: true,
      references: { model: 'compensations', key: 'id' },
    });
    await queryInterface.addColumn('orders', 'discount_cents', {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
    });
    await queryInterface.addIndex('orders', ['coupon_id'], { name: 'idx_order_coupon' });
  },

  async down(queryInterface) {
    await queryInterface.removeIndex('orders', 'idx_order_coupon');
    await queryInterface.removeColumn('orders', 'discount_cents');
    await queryInterface.removeColumn('orders', 'coupon_id');
  },
};
