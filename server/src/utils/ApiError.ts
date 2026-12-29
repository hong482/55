export const ErrorCode = {
  OK: 0,
  INVALID_PARAMS: 40001,
  UNAUTHORIZED: 40101,
  FORBIDDEN: 40301,
  NOT_FOUND: 40401,
  CONFLICT: 40901,
  SYSTEM_ERROR: 50000,
} as const;

export class ApiError extends Error {
  constructor(
    readonly httpStatus: number,
    readonly code: number,
    message: string,
  ) {
    super(message);
  }

  static badRequest(message: string, code: number = ErrorCode.INVALID_PARAMS) {
    return new ApiError(400, code, message);
  }

  static unauthorized(message = '登录已失效，请重新登录') {
    return new ApiError(401, ErrorCode.UNAUTHORIZED, message);
  }

  static forbidden(message = '无权访问') {
    return new ApiError(403, ErrorCode.FORBIDDEN, message);
  }

  static notFound(message = '资源不存在') {
    return new ApiError(404, ErrorCode.NOT_FOUND, message);
  }
}
