const { DataTypes, Sequelize } = require('sequelize');

module.exports = {
  async up(queryInterface) {
    await queryInterface.createTable(
      'workbench_logs',
      {
        id: { type: DataTypes.BIGINT.UNSIGNED, autoIncrement: true, primaryKey: true },
        account_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
        role: { type: DataTypes.STRING(16), allowNull: false },
        action: { type: DataTypes.STRING(48), allowNull: false },
        target_type: { type: DataTypes.STRING(24), allowNull: false },
        target_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
        detail: { type: DataTypes.JSON, allowNull: true },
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

    await queryInterface.addIndex('workbench_logs', ['account_id', 'created_at'], {
      name: 'idx_log_account',
    });
    await queryInterface.addIndex('workbench_logs', ['target_type', 'target_id'], {
      name: 'idx_log_target',
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('workbench_logs');
  },
};
