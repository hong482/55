import cron from 'node-cron';
import { closeExpiredOrders } from '../modules/order/order.service';
import { logger } from '../utils/logger';

export function startJobs() {
  cron.schedule('* * * * *', async () => {
    try {
      const closed = await closeExpiredOrders();
      if (closed > 0) logger.info({ closed }, '支付超时订单已关闭');
    } catch (err) {
      logger.error({ err }, '支付超时任务执行失败');
    }
  });

  logger.info('定时任务已启动：支付超时扫描（每分钟）');
}
