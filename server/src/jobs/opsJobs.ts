import cron from 'node-cron';
import { expireCoupons } from '../modules/compensation/compensation.service';
import { logger } from '../utils/logger';

export function startOpsJobs() {
  cron.schedule('5 0 * * *', async () => {
    try {
      const expired = await expireCoupons();
      logger.info({ expired }, '补偿券过期任务完成');
    } catch (err) {
      logger.error({ err }, '补偿券过期任务执行失败');
    }
  });

  logger.info('运营定时任务已启动：补偿券过期（每日 00:05）');
}
