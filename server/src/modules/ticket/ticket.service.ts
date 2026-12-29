import { Op, Transaction } from 'sequelize';
import { sequelize } from '../../db';
import { Order, OrderStatusLog, Rider, RiderIncome, Ticket, User } from '../../models';
import { ApiError } from '../../utils/ApiError';
import { generateTicketNo } from '../../utils/bizNo';
import { OrderStatus } from '../order/order-status';
import { issueCoupon } from '../compensation/compensation.service';
import { refundOrder } from '../refund/refund.service';

export const APPEAL_TYPES = ['not_received', 'damaged', 'mismatch', 'attitude', 'other'] as const;
export type AppealType = (typeof APPEAL_TYPES)[number];

const ACTIVE_STATUSES = ['open', 'processing', 'escalated'];
const APPEALABLE_STATUSES: string[] = [
  OrderStatus.PICKED_UP,
  OrderStatus.DELIVERED,
  OrderStatus.COMPLETED,
];
const APPEAL_WINDOW_MS = 24 * 60 * 60 * 1000;

interface TicketRelations {
  order?: Order;
  user?: User;
  rider?: Rider;
}

function relations(ticket: Ticket): TicketRelations {
  return ticket as unknown as TicketRelations;
}

export function toTicketDto(ticket: Ticket) {
  const { order, user, rider } = relations(ticket);
  return {
    id: ticket.id,
    ticketNo: ticket.ticketNo,
    orderId: ticket.orderId,
    type: ticket.type,
    source: ticket.source,
    status: ticket.status,
    description: ticket.description,
    images: ticket.images || [],
    result: ticket.result,
    resultRemark: ticket.resultRemark,
    prevOrderStatus: ticket.prevOrderStatus,
    firstResponseAt: ticket.firstResponseAt,
    closedAt: ticket.closedAt,
    createdAt: ticket.createdAt,
    order: order
      ? {
          id: order.id,
          orderNo: order.orderNo,
          status: order.status,
          totalCents: order.totalCents,
          pickupAddress: order.pickupAddress,
          deliveryAddress: order.deliveryAddress,
          createdAt: order.createdAt,
        }
      : null,
    user: user
      ? { id: user.id, nickname: user.nickname, phone: user.phone }
      : null,
    rider: rider
      ? {
          id: rider.id,
          realName: rider.realName,
          phone: rider.phone,
          rating: Number(rider.rating),
          completedOrders: rider.completedOrders,
        }
      : null,
  };
}

async function findActiveAppeal(orderId: number, transaction?: Transaction) {
  return Ticket.findOne({
    where: {
      orderId,
      type: 'appeal',
      status: { [Op.in]: ACTIVE_STATUSES },
    },
    transaction,
  });
}

async function assertAppealable(order: Order) {
  if (!APPEALABLE_STATUSES.includes(order.status)) {
    throw ApiError.badRequest('当前订单状态不可申诉', 40048);
  }
  if (order.status === OrderStatus.COMPLETED) {
    const completedAgo = order.completedAt ? Date.now() - order.completedAt.getTime() : Infinity;
    if (completedAgo > APPEAL_WINDOW_MS) {
      throw ApiError.badRequest('已完成订单超过 24 小时，无法申诉', 40049);
    }
  }
}

/** 用户发起申诉：订单进入仲裁中，已完成订单冻结骑士收益 */
export async function createAppeal(
  userId: number,
  orderId: number,
  input: { type: AppealType; description: string; images: string[] },
) {
  return sequelize.transaction(async (transaction) => {
    const order = await Order.findOne({
      where: { id: orderId, userId },
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    if (!order) throw ApiError.notFound('订单不存在');

    await assertAppealable(order);
    if (await findActiveAppeal(order.id, transaction)) {
      throw ApiError.badRequest('该订单已有进行中的申诉', 40050);
    }

    const ticket = await Ticket.create(
      {
        ticketNo: generateTicketNo(),
        orderId: order.id,
        userId,
        riderId: order.riderId,
        type: 'appeal',
        source: 'user',
        description: input.description,
        images: input.images,
        status: 'open',
        assigneeId: null,
        result: null,
        resultRemark: null,
        prevOrderStatus: order.status,
        firstResponseAt: null,
        closedAt: null,
      },
      { transaction },
    );

    const prevStatus = order.status;
    await order.update(
      { status: OrderStatus.ARBITRATING, version: order.version + 1 },
      { transaction },
    );
    await OrderStatusLog.create(
      {
        orderId: order.id,
        fromStatus: prevStatus,
        toStatus: OrderStatus.ARBITRATING,
        operatorType: 'user',
        operatorId: userId,
        remark: `发起申诉：${input.description.slice(0, 100)}`,
      },
      { transaction },
    );

    if (prevStatus === OrderStatus.COMPLETED) {
      await RiderIncome.update(
        { status: 'frozen' },
        { where: { orderId: order.id, status: 'settled' }, transaction },
      );
    }

    return toTicketDto(ticket);
  });
}

/** 客服主动介入争议订单 */
export async function openArbitrationByCs(
  accountId: number,
  orderId: number,
  description: string,
) {
  return sequelize.transaction(async (transaction) => {
    const order = await Order.findByPk(orderId, { transaction, lock: transaction.LOCK.UPDATE });
    if (!order) throw ApiError.notFound('订单不存在');

    await assertAppealable(order);
    if (await findActiveAppeal(order.id, transaction)) {
      throw ApiError.badRequest('该订单已有进行中的申诉', 40050);
    }

    const ticket = await Ticket.create(
      {
        ticketNo: generateTicketNo(),
        orderId: order.id,
        userId: order.userId,
        riderId: order.riderId,
        type: 'appeal',
        source: 'cs',
        description,
        images: [],
        status: 'processing',
        assigneeId: accountId,
        result: null,
        resultRemark: null,
        prevOrderStatus: order.status,
        firstResponseAt: new Date(),
        closedAt: null,
      },
      { transaction },
    );

    const prevStatus = order.status;
    await order.update(
      { status: OrderStatus.ARBITRATING, version: order.version + 1 },
      { transaction },
    );
    await OrderStatusLog.create(
      {
        orderId: order.id,
        fromStatus: prevStatus,
        toStatus: OrderStatus.ARBITRATING,
        operatorType: 'cs',
        operatorId: accountId,
        remark: `客服介入：${description.slice(0, 100)}`,
      },
      { transaction },
    );

    if (prevStatus === OrderStatus.COMPLETED) {
      await RiderIncome.update(
        { status: 'frozen' },
        { where: { orderId: order.id, status: 'settled' }, transaction },
      );
    }

    return toTicketDto(ticket);
  });
}

/** 差评自动生成客服待办 */
export async function createComplaintForBadReview(
  order: Order,
  rating: number,
  content: string | null,
  transaction: Transaction,
) {
  return Ticket.create(
    {
      ticketNo: generateTicketNo(),
      orderId: order.id,
      userId: order.userId,
      riderId: order.riderId,
      type: 'complaint',
      source: 'system',
      description: `用户给出 ${rating} 星差评${content ? `：${content}` : ''}`,
      images: [],
      status: 'open',
      assigneeId: null,
      result: null,
      resultRemark: null,
      prevOrderStatus: null,
      firstResponseAt: null,
      closedAt: null,
    },
    { transaction },
  );
}

export async function listTickets(query: {
  type?: string;
  status?: string;
  page: number;
  pageSize: number;
}) {
  const where: Record<string, unknown> = {};
  if (query.type) where.type = query.type;
  if (query.status === 'active') where.status = { [Op.in]: ACTIVE_STATUSES };
  else if (query.status) where.status = query.status;

  const { rows, count } = await Ticket.findAndCountAll({
    where,
    include: [
      {
        model: Order,
        as: 'order',
        attributes: ['id', 'orderNo', 'status', 'totalCents', 'pickupAddress', 'deliveryAddress', 'createdAt'],
      },
      { model: User, as: 'user', attributes: ['id', 'nickname', 'phone'] },
      { model: Rider, as: 'rider', attributes: ['id', 'realName', 'phone', 'rating', 'completedOrders'] },
    ],
    order: [['createdAt', 'DESC']],
    offset: (query.page - 1) * query.pageSize,
    limit: query.pageSize,
    distinct: true,
  });

  return {
    list: rows.map(toTicketDto),
    total: count,
    page: query.page,
    pageSize: query.pageSize,
  };
}

export async function getTicketDetail(ticketId: number) {
  const ticket = await Ticket.findByPk(ticketId, {
    include: [
      {
        model: Order,
        as: 'order',
        attributes: [
          'id',
          'orderNo',
          'status',
          'totalCents',
          'pickupName',
          'pickupPhone',
          'pickupAddress',
          'deliveryName',
          'deliveryPhone',
          'deliveryAddress',
          'createdAt',
        ],
      },
      { model: User, as: 'user', attributes: ['id', 'nickname', 'phone'] },
      { model: Rider, as: 'rider', attributes: ['id', 'realName', 'phone', 'rating', 'completedOrders'] },
    ],
  });
  if (!ticket) throw ApiError.notFound('工单不存在');

  const history = await Ticket.findAll({
    where: { orderId: ticket.orderId, id: { [Op.ne]: ticket.id } },
    order: [['createdAt', 'DESC']],
    limit: 10,
  });

  return {
    ...toTicketDto(ticket),
    history: history.map((item) => ({
      id: item.id,
      ticketNo: item.ticketNo,
      type: item.type,
      status: item.status,
      description: item.description,
      result: item.result,
      createdAt: item.createdAt,
    })),
  };
}

/** 客服裁定：全额退款、发放补偿券或驳回，同步订单终态与骑士收益状态 */
export async function resolveTicket(
  accountId: number,
  role: 'cs' | 'admin',
  ticketId: number,
  result: 'refund' | 'reject' | 'compensation',
  remark: string,
  amountCents?: number,
) {
  return sequelize.transaction(async (transaction) => {
    const ticket = await Ticket.findByPk(ticketId, { transaction, lock: transaction.LOCK.UPDATE });
    if (!ticket) throw ApiError.notFound('工单不存在');
    if (!ACTIVE_STATUSES.includes(ticket.status)) {
      throw ApiError.badRequest('工单已处理', 40051);
    }

    const order = await Order.findByPk(ticket.orderId, {
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    if (!order) throw ApiError.notFound('订单不存在');

    if (ticket.type === 'appeal') {
      if (order.status !== OrderStatus.ARBITRATING) {
        throw ApiError.badRequest('工单状态不允许当前操作', 40055);
      }

      if (result === 'refund') {
        await refundOrder(
          order.id,
          {
            operatorType: role,
            operatorId: accountId,
            reason: `申诉裁定全额退款：${remark}`,
            responsibility: 'platform',
          },
          transaction,
        );
      } else {
        const restoreTo = ticket.prevOrderStatus || OrderStatus.DELIVERED;
        await order.update(
          { status: restoreTo, version: order.version + 1 },
          { transaction },
        );
        await OrderStatusLog.create(
          {
            orderId: order.id,
            fromStatus: OrderStatus.ARBITRATING,
            toStatus: restoreTo,
            operatorType: role,
            operatorId: accountId,
            remark:
              result === 'compensation'
                ? `申诉裁定发放补偿券：${remark}`
                : `申诉驳回：${remark}`,
          },
          { transaction },
        );
        await RiderIncome.update(
          { status: 'settled' },
          { where: { orderId: order.id, status: 'frozen' }, transaction },
        );

        if (result === 'compensation') {
          if (!amountCents || !Number.isInteger(amountCents) || amountCents <= 0) {
            throw ApiError.badRequest('请填写补偿券金额', 40064);
          }
          await issueCoupon(
            { accountId, role },
            {
              ticketId: ticket.id,
              amountCents,
              remark: remark ? `工单补偿：${remark}` : '工单补偿',
            },
            transaction,
          );
        }
      }
    } else if (result === 'refund') {
      // 差评投诉裁定退款：仅对未退款订单生效
      await refundOrder(
        order.id,
        {
          operatorType: role,
          operatorId: accountId,
          reason: `投诉裁定全额退款：${remark}`,
          responsibility: 'platform',
        },
        transaction,
      );
    } else if (result === 'compensation') {
      if (!amountCents || !Number.isInteger(amountCents) || amountCents <= 0) {
        throw ApiError.badRequest('请填写补偿券金额', 40064);
      }
      await issueCoupon(
        { accountId, role },
        {
          ticketId: ticket.id,
          amountCents,
          remark: remark ? `工单补偿：${remark}` : '工单补偿',
        },
        transaction,
      );
    }

    const now = new Date();
    await ticket.update(
      {
        status: 'resolved',
        assigneeId: accountId,
        firstResponseAt: ticket.firstResponseAt || now,
        result,
        resultRemark: remark,
        closedAt: now,
      },
      { transaction },
    );

    return toTicketDto(ticket);
  });
}

/** 超过 24 小时未首次响应的工单升级给管理员 */
export async function escalateOverdueTickets(limit = 200): Promise<number> {
  const deadline = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const overdue = await Ticket.findAll({
    where: {
      status: 'open',
      firstResponseAt: null,
      createdAt: { [Op.lt]: deadline },
    },
    attributes: ['id'],
    limit,
  });
  if (overdue.length === 0) return 0;

  const [updated] = await Ticket.update(
    { status: 'escalated' },
    { where: { id: { [Op.in]: overdue.map((item) => item.id) } } },
  );
  return updated;
}
