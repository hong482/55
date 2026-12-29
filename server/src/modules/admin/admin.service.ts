import { sequelize } from '../../db';
import { Rider, RiderCertification } from '../../models';
import { ApiError } from '../../utils/ApiError';

function certificationDto(cert: RiderCertification) {
  const rider = (cert as unknown as { rider?: Rider }).rider;
  return {
    id: cert.id,
    riderId: cert.riderId,
    realName: cert.realName,
    idCardNo: cert.idCardNo,
    idCardFront: cert.idCardFront,
    idCardBack: cert.idCardBack,
    serviceArea: cert.serviceArea,
    status: cert.status,
    rejectReason: cert.rejectReason,
    createdAt: cert.createdAt,
    rider: rider
      ? {
          id: rider.id,
          userId: rider.userId,
          realName: rider.realName,
          phone: rider.phone,
          certStatus: rider.certStatus,
          rating: Number(rider.rating),
          completedOrders: rider.completedOrders,
          activeOrders: rider.activeOrders,
        }
      : null,
  };
}

export async function listPendingCertifications() {
  const list = await RiderCertification.findAll({
    where: { status: 'pending' },
    include: [
      {
        model: Rider,
        as: 'rider',
        attributes: ['id', 'userId', 'realName', 'phone', 'certStatus', 'rating', 'completedOrders', 'activeOrders'],
      },
    ],
    order: [['createdAt', 'ASC']],
  });

  return { list: list.map(certificationDto), total: list.length };
}

export async function reviewCertification(
  adminId: number,
  certificationId: number,
  approved: boolean,
  rejectReason?: string,
) {
  if (!approved && !rejectReason?.trim()) {
    throw ApiError.badRequest('请填写驳回原因', 40039);
  }

  return sequelize.transaction(async (transaction) => {
    const cert = await RiderCertification.findByPk(certificationId, {
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    if (!cert) throw ApiError.notFound('认证记录不存在');
    if (cert.status !== 'pending') {
      throw ApiError.badRequest('该认证已处理', 40040);
    }

    const now = new Date();
    await cert.update(
      {
        status: approved ? 'approved' : 'rejected',
        rejectReason: approved ? null : rejectReason!.trim(),
        reviewedBy: adminId,
        reviewedAt: now,
      },
      { transaction },
    );

    await Rider.update(
      { certStatus: approved ? 'approved' : 'rejected' },
      { where: { id: cert.riderId }, transaction },
    );

    return {
      id: cert.id,
      status: cert.status,
      rejectReason: cert.rejectReason,
      reviewedAt: cert.reviewedAt,
    };
  });
}
