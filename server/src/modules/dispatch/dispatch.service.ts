import { literal, Op } from 'sequelize';
import { DISPATCH } from '../../config/dispatch';
import { Order, OrderTrack } from '../../models';
import { logger } from '../../utils/logger';
import { OrderStatus } from '../order/order-status';

/** 待接单满 15 分钟扩大 1 公里抢单半径，最多扩至 10 公里 */
export async function expandPendingOrders(limit = 200): Promise<number> {
  const now = new Date();
  const expandBefore = new Date(now.getTime() - DISPATCH.expandAfterMs);

  const orders = await Order.findAll({
    where: {
      status: OrderStatus.PENDING_ACCEPT,
      poolAt: { [Op.ne]: null, [Op.lte]: expandBefore },
      grabRadiusM: { [Op.lt]: DISPATCH.maxGrabRadiusM },
      [Op.or]: [{ lastExpandAt: null }, { lastExpandAt: { [Op.lte]: expandBefore } }],
    },
    order: [['poolAt', 'ASC']],
    limit,
  });

  let expanded = 0;
  for (const order of orders) {
    const nextRadius = Math.min(order.grabRadiusM + DISPATCH.expandStepM, DISPATCH.maxGrabRadiusM);
    const [updated] = await Order.update(
      {
        grabRadiusM: nextRadius,
        expandCount: literal('expand_count + 1'),
        lastExpandAt: now,
      },
      {
        where: {
          id: order.id,
          status: OrderStatus.PENDING_ACCEPT,
          grabRadiusM: order.grabRadiusM,
        },
      },
    );

    if (updated > 0) {
      expanded += 1;
      logger.info(
        { orderId: order.id, grabRadiusM: nextRadius },
        '无人接单扩圈完成',
      );
    }
  }

  return expanded;
}

/** 清理 24 小时前的轨迹点 */
export async function cleanupTracks(days = 1): Promise<number> {
  const before = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  return OrderTrack.destroy({ where: { reportedAt: { [Op.lt]: before } } });
}
