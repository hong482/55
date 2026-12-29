const { DataTypes } = require('sequelize');

module.exports = {
  async up(queryInterface) {
    await queryInterface.addColumn('rider_incomes', 'status', {
      type: DataTypes.STRING(16),
      allowNull: false,
      defaultValue: 'settled',
    });
    await queryInterface.addIndex('rider_incomes', ['status'], { name: 'idx_income_status' });
  },

  async down(queryInterface) {
    await queryInterface.removeIndex('rider_incomes', 'idx_income_status');
    await queryInterface.removeColumn('rider_incomes', 'status');
  },
};
