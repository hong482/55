const { DataTypes, Sequelize } = require('sequelize');

module.exports = {
  async up(queryInterface) {
    await queryInterface.createTable(
      'order_tracks',
      {
        id: { type: DataTypes.BIGINT.UNSIGNED, autoIncrement: true, primaryKey: true },
        order_id: {
          type: DataTypes.BIGINT.UNSIGNED,
          allowNull: false,
          references: { model: 'orders', key: 'id' },
        },
        rider_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
        lng: { type: DataTypes.DECIMAL(10, 6), allowNull: false },
        lat: { type: DataTypes.DECIMAL(10, 6), allowNull: false },
        reported_at: { type: DataTypes.DATE, allowNull: false },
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

    await queryInterface.addIndex('order_tracks', ['order_id', 'reported_at'], {
      name: 'idx_track_order',
    });
    await queryInterface.addIndex('order_tracks', ['rider_id', 'reported_at'], {
      name: 'idx_track_rider',
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('order_tracks');
  },
};
