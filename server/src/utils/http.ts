import { NextFunction, Request, RequestHandler, Response } from 'express';

export function ok<T>(res: Response, data: T, message = 'ok') {
  res.json({ code: 0, message, data });
}

export function asyncHandler(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>,
): RequestHandler {
  return (req, res, next) => {
    fn(req, res, next).catch(next);
  };
}
