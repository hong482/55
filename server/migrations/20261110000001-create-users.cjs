const { DataTypes, Sequelize } = require('sequelize');

module.exports = {
  async up(queryInterface) {
    await queryInterface.createTable(
      'users',
      {
        id: { type: DataTypes.BIGINT.UNSIGNED, autoIncrement: true, primaryKey: true },
        platform: { type: DataTypes.STRING(16), allowNull: false },
        openid: { type: DataTypes.STRING(64), allowNull: false },
        unionid: { type: DataTypes.STRING(64), allowNull: true },
        phone: { type: DataTypes.STRING(20), allowNull: true },
        nickname: { type: DataTypes.STRING(64), allowNull: true },
        avatar_url: { type: DataTypes.STRING(512), allowNull: true },
        status: { type: DataTypes.STRING(16), allowNull: false, defaultValue: 'normal' },
        banned_until: { type: DataTypes.DATE, allowNull: true },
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

    await queryInterface.addIndex('users', ['platform', 'openid'], {
      unique: true,
      name: 'uk_platform_openid',
    });
    await queryInterface.addIndex('users', ['unionid'], { name: 'idx_unionid' });
    await queryInterface.addIndex('users', ['phone'], { name: 'idx_phone' });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('users');
  },
};
