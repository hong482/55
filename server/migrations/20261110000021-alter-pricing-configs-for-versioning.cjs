const { DataTypes } = require('sequelize');

module.exports = {
  async up(queryInterface) {
    await queryInterface.addColumn('pricing_configs', 'version_no', {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 1,
    });
    await queryInterface.addColumn('pricing_configs', 'change_reason', {
      type: DataTypes.STRING(200),
      allowNull: true,
    });
    await queryInterface.addColumn('pricing_configs', 'created_by', {
      type: DataTypes.BIGINT.UNSIGNED,
      allowNull: true,
    });
    await queryInterface.addIndex('pricing_configs', ['city_code', 'version_no'], {
      name: 'idx_city_version',
    });
  },

  async down(queryInterface) {
    await queryInterface.removeIndex('pricing_configs', 'idx_city_version');
    await queryInterface.removeColumn('pricing_configs', 'created_by');
    await queryInterface.removeColumn('pricing_configs', 'change_reason');
    await queryInterface.removeColumn('pricing_configs', 'version_no');
  },
};
