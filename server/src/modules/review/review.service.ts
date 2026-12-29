import { Op } from 'sequelize';
import { sequelize } from '../../db';
import { Order, Review, Rider } from '../../models';
import { ApiError } from '../../utils/ApiError';
import { OrderStatus } from '../order/order-status';
import { createComplaintForBadReview } from '../ticket/ticket.service';

export const REVIEW_TAGS = [
  'on_time',
  'attitude',
  'packaging',
  'communication',
  'slow',
  'bad_attitude',
] as const;

const REVIEW_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

export function toReviewDto(review: Review) {
  return {
    id: review.id,
    orderId: review.orderId,
    riderId: review.riderId,
    rating: review.rating,
    tags: review.tags || [],
    content: review.content,
    createdAt: review.createdAt,
  };
}

/** 最近 100 条评价算术平均，rating_count 为全部评价数 */
export async function recalcRiderRating(riderId: number) {
  const [total, recent] = await Promise.all([
    Review.count({ where: { riderId } }),
    Review.findAll({
      where: { riderId },
      order: [['createdAt', 'DESC']],
      limit: 100,
      attributes: ['rating'],
    }),
  ]);

  const rating =
    recent.length > 0
      ? Math.round((recent.reduce((sum, item) => sum + item.rating, 0) / recent.length) * 10) / 10
      : 5.0;

  await Rider.update({ rating, ratingCount: total }, { where: { id: riderId } });
  return { rating, ratingCount: total };
}

export async function recalcAllRiderRatings(limit = 500): Promise<number> {
  const riders = await Rider.findAll({ attributes: ['id'], limit, order: [['id', 'ASC']] });
  for (const rider of riders) {
    await recalcRiderRating(rider.id);
  }
  return riders.length;
}

export async function submitReview(
  userId: number,
  input: { orderId: number; rating: number; tags: string[]; content?: string | null },
) {
  const review = await sequelize.transaction(async (transaction) => {
    const order = await Order.findOne({
      where: { id: input.orderId, userId },
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    if (!order) throw ApiError.notFound('订单不存在');

    if (order.status !== OrderStatus.COMPLETED) {
      throw ApiError.badRequest('当前订单状态不可评价', 40045);
    }
    const completedAgo = order.completedAt ? Date.now() - order.completedAt.getTime() : Infinity;
    if (completedAgo > REVIEW_WINDOW_MS) {
      throw ApiError.badRequest('已超过 7 天评价时限', 40047);
    }
    if (!order.riderId) {
      throw ApiError.badRequest('当前订单无配送骑士', 40045);
    }

    const existing = await Review.findOne({ where: { orderId: order.id }, transaction });
    if (existing) {
      throw ApiError.badRequest('该订单已评价', 40046);
    }

    const content = input.content?.trim() || null;
    let created: Review;
    try {
      created = await Review.create(
        {
          orderId: order.id,
          userId,
          riderId: order.riderId,
          rating: input.rating,
          tags: input.tags,
          content,
        },
        { transaction },
      );
    } catch (err) {
      if ((err as { name?: string }).name === 'SequelizeUniqueConstraintError') {
        throw ApiError.badRequest('该订单已评价', 40046);
      }
      throw err;
    }

    if (input.rating <= 2) {
      await createComplaintForBadReview(order, input.rating, content, transaction);
    }

    return created;
  });

  await recalcRiderRating(review.riderId);
  return toReviewDto(review);
}

export async function getReviewByOrder(userId: number, orderId: number) {
  const order = await Order.findOne({ where: { id: orderId, userId }, attributes: ['id'] });
  if (!order) throw ApiError.notFound('订单不存在');

  const review = await Review.findOne({ where: { orderId } });
  return review ? toReviewDto(review) : null;
}

export async function listRiderReviews(riderId: number, page: number, pageSize: number) {
  const { rows, count } = await Review.findAndCountAll({
    where: { riderId },
    order: [['createdAt', 'DESC']],
    offset: (page - 1) * pageSize,
    limit: pageSize,
  });
  return {
    list: rows.map(toReviewDto),
    total: count,
    page,
    pageSize,
  };
}

/** 供客服查看订单历史差评 */
export async function listOrderReviews(orderIds: number[]) {
  if (orderIds.length === 0) return [];
  const rows = await Review.findAll({
    where: { orderId: { [Op.in]: orderIds } },
    order: [['createdAt', 'DESC']],
    limit: 20,
  });
  return rows.map(toReviewDto);
}
