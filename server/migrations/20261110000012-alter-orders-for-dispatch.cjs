const { DataTypes } = require('sequelize');

module.exports = {
  async up(queryInterface) {
    await queryInterface.addColumn('orders', 'grab_radius_m', {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 3000,
    });
    await queryInterface.addColumn('orders', 'expand_count', {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
    });
    await queryInterface.addColumn('orders', 'last_expand_at', {
      type: DataTypes.DATE,
      allowNull: true,
    });
    await queryInterface.addColumn('orders', 'pool_at', { type: DataTypes.DATE, allowNull: true });
    await queryInterface.addColumn('orders', 'arrived_at', {
      type: DataTypes.DATE,
      allowNull: true,
    });
    await queryInterface.addColumn('orders', 'pickup_code', {
      type: DataTypes.STRING(32),
      allowNull: true,
    });
    await queryInterface.addColumn('orders', 'pickup_photo', {
      type: DataTypes.STRING(255),
      allowNull: true,
    });
    await queryInterface.addColumn('orders', 'delivery_photo', {
      type: DataTypes.STRING(255),
      allowNull: true,
    });
    await queryInterface.addColumn('orders', 'delivery_note', {
      type: DataTypes.STRING(200),
      allowNull: true,
    });

    await queryInterface.addIndex('orders', ['status', 'pool_at'], { name: 'idx_pool_at' });
  },

  async down(queryInterface) {
    await queryInterface.removeIndex('orders', 'idx_pool_at');
    await queryInterface.removeColumn('orders', 'delivery_note');
    await queryInterface.removeColumn('orders', 'delivery_photo');
    await queryInterface.removeColumn('orders', 'pickup_photo');
    await queryInterface.removeColumn('orders', 'pickup_code');
    await queryInterface.removeColumn('orders', 'arrived_at');
    await queryInterface.removeColumn('orders', 'pool_at');
    await queryInterface.removeColumn('orders', 'last_expand_at');
    await queryInterface.removeColumn('orders', 'expand_count');
    await queryInterface.removeColumn('orders', 'grab_radius_m');
  },
};
