import cron from 'node-cron';
import { recalcAllRiderRatings } from '../modules/review/review.service';
import { escalateOverdueTickets } from '../modules/ticket/ticket.service';
import { logger } from '../utils/logger';

export function startExceptionJobs() {
  cron.schedule('0 * * * *', async () => {
    try {
      const escalated = await escalateOverdueTickets();
      if (escalated > 0) logger.info({ escalated }, '超时未响应工单已升级');
    } catch (err) {
      logger.error({ err }, '工单升级任务执行失败');
    }
  });

  cron.schedule('30 * * * *', async () => {
    try {
      const total = await recalcAllRiderRatings();
      logger.info({ total }, '骑士评分已重算');
    } catch (err) {
      logger.error({ err }, '评分重算任务执行失败');
    }
  });

  logger.info('异常处理定时任务已启动：工单升级（每小时）、评分重算（每小时 30 分）');
}
