import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { User } from '../models';
import { ApiError } from '../utils/ApiError';

export type Role = 'user' | 'rider' | 'cs' | 'admin';

export interface AuthPayload {
  sub: string;
  role: Role;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      auth?: AuthPayload;
    }
  }
}

export async function authenticate(req: Request, _res: Response, next: NextFunction) {
  try {
    const header = req.headers.authorization || '';
    const [scheme, token] = header.split(' ');
    if (scheme !== 'Bearer' || !token) {
      throw ApiError.unauthorized('缺少登录凭证');
    }

    const payload = jwt.verify(token, env.jwtSecret) as AuthPayload;

    // 用户/骑士账号注销后立即失效，其他端 token 不受影响
    if (payload.role === 'user') {
      const user = await User.findByPk(Number(payload.sub));
      if (!user || user.status === 'deleted') {
        throw ApiError.unauthorized('账号已注销，请重新登录');
      }
    }

    req.auth = payload;
    next();
  } catch (err) {
    next(err instanceof ApiError ? err : ApiError.unauthorized());
  }
}

export function requireRole(...roles: Role[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.auth || !roles.includes(req.auth.role)) {
      throw ApiError.forbidden();
    }
    next();
  };
}
