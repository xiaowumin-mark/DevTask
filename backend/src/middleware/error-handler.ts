// 统一错误处理与 404

import type { NextFunction, Request, Response } from 'express'
import { AppError } from '../errors'

export function apiNotFoundHandler(_req: Request, res: Response): void {
  res.status(404).json({
    success: false,
    error: { code: 'NOT_FOUND', message: '接口不存在' },
  })
}

interface BodyParseErrorLike {
  type?: string
  status?: number
}

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction): void {
  if (err instanceof AppError) {
    const body: Record<string, unknown> = {
      success: false,
      error: {
        code: err.code,
        message: err.message,
        ...(err.details !== undefined ? { details: err.details } : {}),
      },
    }
    res.status(err.status).json(body)
    return
  }

  // express.json 解析失败 -> 400 INVALID_JSON
  const parseError = err as BodyParseErrorLike
  if (parseError?.type === 'entity.parse.failed' || (parseError?.status === 400 && err instanceof SyntaxError)) {
    res.status(400).json({
      success: false,
      error: { code: 'INVALID_JSON', message: '请求体不是合法的 JSON' },
    })
    return
  }

  console.error('[devtask] 未处理的服务端错误:', err)
  res.status(500).json({
    success: false,
    error: { code: 'INTERNAL_ERROR', message: '服务器内部错误' },
  })
}
