import { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { ApiError, ErrorCode } from '../utils/ApiError';
import { logger } from '../utils/logger';

export function notFoundHandler(_req: Request, res: Response) {
  res.status(404).json({ code: ErrorCode.NOT_FOUND, message: '接口不存在', data: null });
}

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof ApiError) {
    res.status(err.httpStatus).json({ code: err.code, message: err.message, data: null });
    return;
  }

  if (err instanceof ZodError) {
    const message = err.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
    res.status(400).json({ code: ErrorCode.INVALID_PARAMS, message, data: null });
    return;
  }

  logger.error({ err }, 'unhandled error');
  res.status(500).json({ code: ErrorCode.SYSTEM_ERROR, message: '服务开小差了，请稍后重试', data: null });
}
