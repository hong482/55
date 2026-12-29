const { DataTypes, Sequelize } = require('sequelize');

module.exports = {
  async up(queryInterface) {
    await queryInterface.createTable(
      'riders',
      {
        id: { type: DataTypes.BIGINT.UNSIGNED, autoIncrement: true, primaryKey: true },
        user_id: {
          type: DataTypes.BIGINT.UNSIGNED,
          allowNull: false,
          references: { model: 'users', key: 'id' },
        },
        real_name: { type: DataTypes.STRING(32), allowNull: false },
        phone: { type: DataTypes.STRING(20), allowNull: false },
        cert_status: { type: DataTypes.STRING(16), allowNull: false, defaultValue: 'pending' },
        rating: { type: DataTypes.DECIMAL(2, 1), allowNull: false, defaultValue: 5.0 },
        rating_count: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
        completed_orders: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
        active_orders: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
        accept_enabled: { type: DataTypes.TINYINT, allowNull: false, defaultValue: 0 },
        banned_until: { type: DataTypes.DATE, allowNull: true },
        cancel_count_today: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
        cancel_count_date: { type: DataTypes.DATEONLY, allowNull: true },
        last_lng: { type: DataTypes.DECIMAL(10, 6), allowNull: true },
        last_lat: { type: DataTypes.DECIMAL(10, 6), allowNull: true },
        last_located_at: { type: DataTypes.DATE, allowNull: true },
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

    await queryInterface.addIndex('riders', ['user_id'], { unique: true, name: 'uk_rider_user' });
    await queryInterface.addIndex('riders', ['cert_status'], { name: 'idx_cert_status' });
    await queryInterface.addIndex('riders', ['accept_enabled', 'banned_until'], {
      name: 'idx_accept',
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('riders');
  },
};
