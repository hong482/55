'use strict';

/** 用户端与骑士端改用手机号 + 密码登录，需要给 users 表增加密码哈希列 */
module.exports = {
  async up(queryInterface, Sequelize) {
    const table = await queryInterface.describeTable('users');
    if (!table.password_hash) {
      await queryInterface.addColumn('users', 'password_hash', {
        type: Sequelize.STRING(100),
        allowNull: true,
        after: 'phone',
      });
    }
  },

  async down(queryInterface) {
    const table = await queryInterface.describeTable('users');
    if (table.password_hash) {
      await queryInterface.removeColumn('users', 'password_hash');
    }
  },
};
