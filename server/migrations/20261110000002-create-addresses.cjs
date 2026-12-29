const { DataTypes, Sequelize } = require('sequelize');

module.exports = {
  async up(queryInterface) {
    await queryInterface.createTable(
      'addresses',
      {
        id: { type: DataTypes.BIGINT.UNSIGNED, autoIncrement: true, primaryKey: true },
        user_id: {
          type: DataTypes.BIGINT.UNSIGNED,
          allowNull: false,
          references: { model: 'users', key: 'id' },
          onDelete: 'CASCADE',
        },
        contact_name: { type: DataTypes.STRING(32), allowNull: false },
        contact_phone: { type: DataTypes.STRING(20), allowNull: false },
        region: { type: DataTypes.STRING(128), allowNull: false },
        detail: { type: DataTypes.STRING(255), allowNull: false },
        house_no: { type: DataTypes.STRING(64), allowNull: true },
        lng: { type: DataTypes.DECIMAL(10, 6), allowNull: false },
        lat: { type: DataTypes.DECIMAL(10, 6), allowNull: false },
        tag: { type: DataTypes.STRING(16), allowNull: false, defaultValue: 'home' },
        is_default: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
        deleted_at: { type: DataTypes.DATE, allowNull: true },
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

    await queryInterface.addIndex('addresses', ['user_id', 'deleted_at'], { name: 'idx_user' });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('addresses');
  },
};
