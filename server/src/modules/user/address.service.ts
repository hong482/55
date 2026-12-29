import { Op } from 'sequelize';
import { sequelize } from '../../db';
import { Address } from '../../models';
import { ApiError } from '../../utils/ApiError';

export interface AddressInput {
  contactName: string;
  contactPhone: string;
  region: string;
  detail: string;
  houseNo?: string | null;
  lng: number;
  lat: number;
  tag: 'home' | 'school' | 'company';
  isDefault: boolean;
}

export function toAddressDto(address: Address) {
  return {
    id: address.id,
    contactName: address.contactName,
    contactPhone: address.contactPhone,
    region: address.region,
    detail: address.detail,
    houseNo: address.houseNo,
    lng: Number(address.lng),
    lat: Number(address.lat),
    tag: address.tag,
    isDefault: address.isDefault,
    createdAt: address.createdAt,
  };
}

async function findOwned(userId: number, id: number) {
  const address = await Address.findOne({ where: { id, userId, deletedAt: null } });
  if (!address) throw ApiError.notFound('地址不存在');
  return address;
}

export async function listAddresses(userId: number) {
  const rows = await Address.findAll({
    where: { userId, deletedAt: null },
    order: [
      ['isDefault', 'DESC'],
      ['updatedAt', 'DESC'],
    ],
  });
  return rows.map(toAddressDto);
}

export async function createAddress(userId: number, input: AddressInput) {
  return sequelize.transaction(async (transaction) => {
    const existing = await Address.count({ where: { userId, deletedAt: null }, transaction });
    const isDefault = input.isDefault || existing === 0;

    if (isDefault) {
      await Address.update(
        { isDefault: false },
        { where: { userId, deletedAt: null }, transaction },
      );
    }

    const address = await Address.create(
      { ...input, houseNo: input.houseNo ?? null, userId, isDefault },
      { transaction },
    );
    return toAddressDto(address);
  });
}

export async function updateAddress(userId: number, id: number, input: AddressInput) {
  return sequelize.transaction(async (transaction) => {
    const address = await findOwned(userId, id);

    if (input.isDefault) {
      await Address.update(
        { isDefault: false },
        { where: { userId, deletedAt: null, id: { [Op.ne]: id } }, transaction },
      );
    }

    await address.update(
      { ...input, houseNo: input.houseNo ?? null },
      { transaction },
    );
    return toAddressDto(address);
  });
}

export async function removeAddress(userId: number, id: number) {
  const address = await findOwned(userId, id);
  await address.update({ deletedAt: new Date() });

  if (address.isDefault) {
    const next = await Address.findOne({
      where: { userId, deletedAt: null },
      order: [['updatedAt', 'DESC']],
    });
    if (next) await next.update({ isDefault: true });
  }
}
