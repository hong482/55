import { createApp } from './app';
import { env } from './config/env';
import { sequelize } from './db';
import { startDispatchJobs } from './jobs/dispatchJobs';
import { startExceptionJobs } from './jobs/exceptionJobs';
import { startOpsJobs } from './jobs/opsJobs';
import { startJobs } from './jobs/paymentTimeout';
import './models';
import { logger } from './utils/logger';

async function bootstrap() {
  await sequelize.authenticate();
  logger.info({ database: env.db.name }, 'MySQL 连接成功');

  const app = createApp();
  app.listen(env.port, () => {
    logger.info(`服务已启动：http://127.0.0.1:${env.port}`);
  });

  startJobs();
  startDispatchJobs();
  startExceptionJobs();
  startOpsJobs();
}

bootstrap().catch((err) => {
  logger.error({ err }, '服务启动失败');
  process.exit(1);
});
