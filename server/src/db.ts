import { Sequelize } from 'sequelize';
import { env } from './config/env';

export const sequelize = new Sequelize(env.db.name, env.db.user, env.db.password, {
  host: env.db.host,
  port: env.db.port,
  dialect: 'mysql',
  timezone: '+08:00',
  logging: false,
  define: {
    underscored: true,
    timestamps: true,
  },
});
