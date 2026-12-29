const path = require('path');

require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

const shared = {
  username: process.env.DB_USER || 'errand',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'errand',
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT || 3306),
  dialect: 'mysql',
  timezone: '+08:00',
  logging: false,
  define: {
    underscored: true,
    timestamps: true,
  },
};

module.exports = {
  development: shared,
  test: { ...shared, database: `${shared.database}_test` },
  production: { ...shared },
};
