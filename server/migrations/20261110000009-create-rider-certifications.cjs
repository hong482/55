const { DataTypes, Sequelize } = require('sequelize');

module.exports = {
  async up(queryInterface) {
    await queryInterface.createTable(
      'rider_certifications',
      {
        id: { type: DataTypes.BIGINT.UNSIGNED, autoIncrement: true, primaryKey: true },
        rider_id: {
          type: DataTypes.BIGINT.UNSIGNED,
          allowNull: false,
          references: { model: 'riders', key: 'id' },
        },
        real_name: { type: DataTypes.STRING(32), allowNull: false },
        id_card_no: { type: DataTypes.STRING(32), allowNull: false },
        id_card_front: { type: DataTypes.STRING(512), allowNull: false },
        id_card_back: { type: DataTypes.STRING(512), allowNull: false },
        service_area: { type: DataTypes.STRING(64), allowNull: false },
        status: { type: DataTypes.STRING(16), allowNull: false, defaultValue: 'pending' },
        reject_reason: { type: DataTypes.STRING(200), allowNull: true },
        reviewed_by: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
        reviewed_at: { type: DataTypes.DATE, allowNull: true },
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

    await queryInterface.addIndex('rider_certifications', ['rider_id', 'created_at'], {
      name: 'idx_rider_cert',
    });
    await queryInterface.addIndex('rider_certifications', ['status', 'created_at'], {
      name: 'idx_cert_status',
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('rider_certifications');
  },
};
