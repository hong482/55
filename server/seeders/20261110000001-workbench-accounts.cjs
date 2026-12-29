const bcrypt = require('bcryptjs');

const ACCOUNTS = [
  { username: 'admin', password: 'admin123', role: 'admin', displayName: '系统管理员' },
  { username: 'cs', password: 'cs123456', role: 'cs', displayName: '客服专员' },
];

module.exports = {
  async up(queryInterface) {
    const now = new Date();
    const existing = await queryInterface.sequelize.query(
      "SELECT username FROM workbench_accounts WHERE username IN ('admin', 'cs')",
      { type: queryInterface.sequelize.QueryTypes.SELECT },
    );
    const existingNames = new Set(existing.map((row) => row.username));

    const rows = [];
    for (const account of ACCOUNTS) {
      if (existingNames.has(account.username)) continue;
      rows.push({
        username: account.username,
        password_hash: await bcrypt.hash(account.password, 10),
        role: account.role,
        display_name: account.displayName,
        status: 'active',
        created_at: now,
        updated_at: now,
      });
    }

    if (rows.length > 0) {
      await queryInterface.bulkInsert('workbench_accounts', rows);
    }
  },

  async down(queryInterface) {
    const { Op } = require('sequelize');
    await queryInterface.bulkDelete('workbench_accounts', {
      username: { [Op.in]: ACCOUNTS.map((a) => a.username) },
    });
  },
};
