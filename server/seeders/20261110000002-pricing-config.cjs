const WEIGHT_RULES = [
  { maxKg: 5, feeCents: 0 },
  { maxKg: 10, feeCents: 200 },
  { overKg: 10, stepKg: 5, stepFeeCents: 300 },
];

module.exports = {
  async up(queryInterface) {
    const existing = await queryInterface.sequelize.query(
      "SELECT id FROM pricing_configs WHERE city_code = '440300' LIMIT 1",
      { type: queryInterface.sequelize.QueryTypes.SELECT },
    );
    if (existing.length > 0) return;

    const now = new Date();
    await queryInterface.bulkInsert('pricing_configs', [
      {
        city_code: '440300',
        base_price_cents: 500,
        base_distance_m: 3000,
        per_km_cents: 150,
        road_factor: 1.3,
        weight_rules: JSON.stringify(WEIGHT_RULES),
        night_fee_cents: 300,
        night_start: '22:00',
        night_end: '06:00',
        max_amount_cents: 10000,
        service_radius_m: 10000,
        grab_radius_m: 3000,
        platform_fee_rate: 0.1,
        min_rating: 4.0,
        is_active: true,
        created_at: now,
        updated_at: now,
      },
    ]);
  },

  async down(queryInterface) {
    await queryInterface.bulkDelete('pricing_configs', { city_code: '440300' });
  },
};
