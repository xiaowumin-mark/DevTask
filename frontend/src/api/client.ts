// 统一 HTTP 客户端：超时控制、统一错误码、结构化错误

import type { ApiErrorBody, ErrorCode } from '@devtask/shared'

export type ClientErrorCode = ErrorCode | 'NETWORK_ERROR' | 'TIMEOUT' | 'BAD_RESPONSE' | 'UNKNOWN'

export class ApiError extends Error {
  constructor(
    public readonly code: ClientErrorCode,
    message: string,
    public readonly status?: number,
    public readonly details?: unknown,
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

export function toApiError(err: unknown): ApiError {
  if (err instanceof ApiError) return err
  if (err instanceof Error) return new ApiError('UNKNOWN', err.message)
  return new ApiError('UNKNOWN', String(err))
}

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE'
  body?: unknown
  timeoutMs?: number
}

const DEFAULT_TIMEOUT_MS = 10_000

function isAbortError(err: unknown): boolean {
  return err instanceof Error && err.name === 'AbortError'
}

export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, timeoutMs = DEFAULT_TIMEOUT_MS } = options
  const controller = new AbortController()
  let timedOut = false
  const timer = setTimeout(() => {
    timedOut = true
    controller.abort()
  }, timeoutMs)

  let response: Response
  try {
    response = await fetch(path, {
      method,
      headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    })
  } catch (err) {
    if (timedOut || isAbortError(err)) {
      throw new ApiError('TIMEOUT', '请求超时，请稍后重试')
    }
    throw new ApiError('NETWORK_ERROR', '网络连接失败，请检查网络或确认后端服务已启动')
  } finally {
    clearTimeout(timer)
  }

  let payload: unknown = null
  try {
    payload = await response.json()
  } catch {
    throw new ApiError('BAD_RESPONSE', `服务器响应不是合法的 JSON（HTTP ${response.status}）`, response.status)
  }

  if (!response.ok) {
    // 统一错误封套：{ success: false, error: { code, message, details? } }
    const envelope = payload as { success?: boolean; error?: Partial<ApiErrorBody> } | null
    const errorBody = envelope?.error
    if (errorBody !== undefined && typeof errorBody.code === 'string' && typeof errorBody.message === 'string') {
      throw new ApiError(errorBody.code as ErrorCode, errorBody.message, response.status, errorBody.details)
    }
    throw new ApiError('UNKNOWN', `请求失败（HTTP ${response.status}）`, response.status)
  }

  const success = payload as { success?: boolean; data?: T } | null
  if (success !== null && success.success === true) return success.data as T
  throw new ApiError('BAD_RESPONSE', '服务器响应格式错误', response.status)
}
