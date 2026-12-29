import cron from 'node-cron';
import { autoCompleteDeliveredOrders } from '../modules/order/order-state.service';
import { cleanupTracks, expandPendingOrders } from '../modules/dispatch/dispatch.service';
import { logger } from '../utils/logger';

export function startDispatchJobs() {
  cron.schedule('*/5 * * * *', async () => {
    try {
      const expanded = await expandPendingOrders();
      if (expanded > 0) logger.info({ expanded }, '无人接单订单已扩圈');
    } catch (err) {
      logger.error({ err }, '扩圈任务执行失败');
    }
  });

  cron.schedule('*/10 * * * *', async () => {
    try {
      const completed = await autoCompleteDeliveredOrders();
      if (completed > 0) logger.info({ completed }, '已送达订单自动确认完成');
    } catch (err) {
      logger.error({ err }, '自动确认任务执行失败');
    }
  });

  cron.schedule('0 3 * * *', async () => {
    try {
      const removed = await cleanupTracks();
      if (removed > 0) logger.info({ removed }, '过期轨迹点已清理');
    } catch (err) {
      logger.error({ err }, '轨迹清理任务执行失败');
    }
  });

  logger.info('履约定时任务已启动：扩圈（5 分钟）、自动确认（10 分钟）、轨迹清理（每日 03:00）');
}
