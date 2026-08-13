// 后端应用错误：携带稳定错误码与 HTTP 状态码，由统一错误中间件输出

import type { ErrorCode, ValidationIssue } from '@devtask/shared'

export class AppError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: ErrorCode,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message)
    this.name = 'AppError'
  }
}

export function validationError(issues: ValidationIssue[]): AppError {
  return new AppError(
    400,
    'VALIDATION_ERROR',
    issues[0]?.message ?? '请求参数不合法',
    { issues },
  )
}
