import { createHash } from 'crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { Op } from 'sequelize';
import { env } from '../../config/env';
import { Role } from '../../middleware/auth';
import { Order, Rider, User, WorkbenchAccount } from '../../models';
import { OrderStatus } from '../order/order-status';
import { ApiError } from '../../utils/ApiError';
import { logger } from '../../utils/logger';

export type Platform = 'weixin' | 'alipay' | 'toutiao';

interface MiniIdentity {
  openid: string;
  unionid: string | null;
  mock: boolean;
}

async function resolveWechatIdentity(code: string, deviceId?: string): Promise<MiniIdentity> {
  if (!env.wechat.appId || !env.wechat.secret) {
    return mockIdentity('weixin', code, deviceId);
  }

  const url =
    'https://api.weixin.qq.com/sns/jscode2session' +
    `?appid=${encodeURIComponent(env.wechat.appId)}` +
    `&secret=${encodeURIComponent(env.wechat.secret)}` +
    `&js_code=${encodeURIComponent(code)}&grant_type=authorization_code`;

  const resp = await fetch(url);
  const body = (await resp.json()) as {
    openid?: string;
    unionid?: string;
    errcode?: number;
    errmsg?: string;
  };

  if (!body.openid) {
    throw ApiError.badRequest(`微信登录失败：${body.errmsg || body.errcode || '未获取到 openid'}`, 40002);
  }

  return { openid: body.openid, unionid: body.unionid || null, mock: false };
}

function mockIdentity(platform: Platform, code: string, deviceId?: string): MiniIdentity {
  // 模拟登录：wx.login 的 code 一次性有效，用 code 派生 openid 会导致每次登录
  // 都创建新用户、丢失实名认证与骑士数据，因此优先使用客户端持久化的设备标识。
  const seed = deviceId ? `${platform}:device:${deviceId}` : `${platform}:${code}`;
  const digest = createHash('sha1').update(seed).digest('hex').slice(0, 24);
  logger.warn({ platform }, '未配置平台密钥，使用模拟 openid 登录');
  return { openid: `${platform}_${digest}`, unionid: null, mock: true };
}

function signToken(payload: { sub: number; role: Role }) {
  return jwt.sign({ sub: String(payload.sub), role: payload.role }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn as jwt.SignOptions['expiresIn'],
  });
}

function assertNotBanned(user: User) {
  if (user.status === 'deleted') {
    throw ApiError.forbidden('该账号已注销，无法登录');
  }
  if (user.status !== 'banned') return;
  if (!user.bannedUntil || user.bannedUntil.getTime() > Date.now()) {
    throw ApiError.forbidden('账号已被封禁，如有疑问请联系客服');
  }
}

/** 注销后仍会阻塞登录的未完结订单状态 */
const UNFINISHED_ORDER_STATUSES = [
  OrderStatus.PENDING_PAYMENT,
  OrderStatus.PENDING_ACCEPT,
  OrderStatus.ACCEPTED,
  OrderStatus.PICKED_UP,
  OrderStatus.DELIVERED,
  OrderStatus.REFUNDING,
  OrderStatus.ARBITRATING,
];

/**
 * 注销当前账号：软删除并阻止后续登录。
 * 存在未完成订单或进行中的配送时不允许注销。
 */
export async function deleteAccount(userId: number) {
  const user = await User.findByPk(userId);
  if (!user) throw ApiError.notFound('账号不存在');
  if (user.status === 'deleted') throw ApiError.badRequest('账号已注销', 40086);

  const unfinished = await Order.count({
    where: { userId, status: { [Op.in]: UNFINISHED_ORDER_STATUSES } },
  });
  if (unfinished > 0) {
    throw ApiError.badRequest('还有未完成的订单，请处理完成后再注销', 40087);
  }

  const rider = await Rider.findOne({ where: { userId } });
  if (rider) {
    const delivering = await Order.count({
      where: {
        riderId: rider.id,
        status: {
          [Op.in]: [OrderStatus.ACCEPTED, OrderStatus.PICKED_UP, OrderStatus.DELIVERED],
        },
      },
    });
    if (delivering > 0) {
      throw ApiError.badRequest('还有进行中的配送订单，请处理完成后再注销', 40088);
    }
    await rider.update({ acceptEnabled: false });
  }

  await user.update({ status: 'deleted', passwordHash: null });
  logger.info({ userId }, '账号已注销');
  return { status: 'deleted' };
}

export async function miniLogin(platform: Platform, code: string, deviceId?: string) {
  const identity =
    platform === 'weixin'
      ? await resolveWechatIdentity(code, deviceId)
      : mockIdentity(platform, code, deviceId);

  const [user] = await User.findOrCreate({
    where: { platform, openid: identity.openid },
    defaults: {
      platform,
      openid: identity.openid,
      unionid: identity.unionid,
      status: 'normal',
    },
  });

  assertNotBanned(user);

  return {
    token: signToken({ sub: user.id, role: 'user' }),
    user: {
      id: user.id,
      role: 'user' as Role,
      nickname: user.nickname,
      avatarUrl: user.avatarUrl,
      phone: user.phone,
      platform: user.platform,
    },
    mock: identity.mock,
  };
}

/** 用户端与骑士端共用的手机号密码登录，手机号首次登录自动创建账号。 */
export async function loginByPhone(phone: string, password: string) {
  const openid = `phone_${phone}`;
  let user = await User.findOne({ where: { platform: 'weixin', openid } });

  if (!user) {
    const passwordHash = await bcrypt.hash(password, 10);
    user = await User.create({
      platform: 'weixin',
      openid,
      phone,
      passwordHash,
      nickname: `用户${phone.slice(-4)}`,
      status: 'normal',
    });
    logger.info({ userId: user.id }, '手机号首次登录，已自动创建账号');
  } else {
    assertNotBanned(user);
    const matched = user.passwordHash
      ? await bcrypt.compare(password, user.passwordHash)
      : false;
    if (!matched) throw ApiError.unauthorized('手机号或密码不正确');
  }

  assertNotBanned(user);

  return {
    token: signToken({ sub: user.id, role: 'user' }),
    user: {
      id: user.id,
      role: 'user' as Role,
      nickname: user.nickname,
      avatarUrl: user.avatarUrl,
      phone: user.phone,
      platform: user.platform,
    },
  };
}

export async function workbenchLogin(username: string, password: string, role?: 'cs' | 'admin') {
  const account = await WorkbenchAccount.findOne({ where: { username } });
  if (!account) {
    throw ApiError.badRequest('账号或密码错误', 40003);
  }
  if (account.status !== 'active') {
    throw ApiError.forbidden('账号已停用');
  }
  if (role && account.role !== role) {
    throw ApiError.forbidden('该账号无权进入此工作台');
  }

  const matched = await bcrypt.compare(password, account.passwordHash);
  if (!matched) {
    throw ApiError.badRequest('账号或密码错误', 40003);
  }

  return {
    token: signToken({ sub: account.id, role: account.role }),
    user: {
      id: account.id,
      role: account.role,
      nickname: account.displayName,
      avatarUrl: null,
      phone: null,
      platform: 'workbench',
    },
  };
}

export async function getProfile(auth: { sub: string; role: Role }) {
  if (auth.role === 'cs' || auth.role === 'admin') {
    const account = await WorkbenchAccount.findByPk(auth.sub);
    if (!account) throw ApiError.unauthorized();
    return {
      id: account.id,
      role: account.role,
      nickname: account.displayName,
      avatarUrl: null,
      phone: null,
      platform: 'workbench',
    };
  }

  const user = await User.findByPk(auth.sub);
  if (!user) throw ApiError.unauthorized();
  assertNotBanned(user);
  return {
    id: user.id,
    role: auth.role,
    nickname: user.nickname,
    avatarUrl: user.avatarUrl,
    phone: user.phone,
    platform: user.platform,
  };
}
