const { DataTypes, Sequelize } = require('sequelize');

module.exports = {
  async up(queryInterface) {
    await queryInterface.createTable(
      'pricing_configs',
      {
        id: { type: DataTypes.BIGINT.UNSIGNED, autoIncrement: true, primaryKey: true },
        city_code: { type: DataTypes.STRING(16), allowNull: false },
        base_price_cents: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 500 },
        base_distance_m: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 3000 },
        per_km_cents: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 150 },
        road_factor: { type: DataTypes.DECIMAL(3, 2), allowNull: false, defaultValue: 1.3 },
        weight_rules: { type: DataTypes.JSON, allowNull: false },
        night_fee_cents: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 300 },
        night_start: { type: DataTypes.STRING(5), allowNull: false, defaultValue: '22:00' },
        night_end: { type: DataTypes.STRING(5), allowNull: false, defaultValue: '06:00' },
        max_amount_cents: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 10000 },
        service_radius_m: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 10000 },
        grab_radius_m: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 3000 },
        platform_fee_rate: { type: DataTypes.DECIMAL(4, 3), allowNull: false, defaultValue: 0.1 },
        min_rating: { type: DataTypes.DECIMAL(2, 1), allowNull: false, defaultValue: 4.0 },
        is_active: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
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

    await queryInterface.addIndex('pricing_configs', ['city_code', 'is_active'], {
      name: 'idx_city_active',
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('pricing_configs');
  },
};
