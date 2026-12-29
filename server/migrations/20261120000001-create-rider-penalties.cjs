const { DataTypes, Sequelize } = require('sequelize');

module.exports = {
  async up(queryInterface) {
    await queryInterface.createTable(
      'rider_penalties',
      {
        id: { type: DataTypes.BIGINT.UNSIGNED, autoIncrement: true, primaryKey: true },
        rider_id: {
          type: DataTypes.BIGINT.UNSIGNED,
          allowNull: false,
          references: { model: 'riders', key: 'id' },
        },
        amount_cents: { type: DataTypes.INTEGER, allowNull: false },
        reason: { type: DataTypes.STRING(200), allowNull: false },
        operator_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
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

    await queryInterface.addIndex('rider_penalties', ['rider_id', 'created_at'], {
      name: 'idx_penalty_rider',
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('rider_penalties');
  },
};
