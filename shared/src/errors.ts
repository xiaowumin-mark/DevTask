// 稳定的 API 错误码。前端只依赖 code 判断分支，不解析错误字符串。

export const ERROR_CODES = [
  'VALIDATION_ERROR',
  'INVALID_JSON',
  'INVALID_IMPORT',
  'TASK_NOT_FOUND',
  'VERSION_CONFLICT',
  'NOT_FOUND',
  'INTERNAL_ERROR',
  'SIMULATED_FAILURE',
] as const

export type ErrorCode = (typeof ERROR_CODES)[number]

export interface ApiErrorBody {
  code: ErrorCode
  message: string
  details?: unknown
}

export interface ApiSuccessBody<T> {
  success: true
  data: T
}

export interface ApiFailureBody {
  success: false
  error: ApiErrorBody
}

export type ApiResponseBody<T> = ApiSuccessBody<T> | ApiFailureBody

export const VERSION_CONFLICT_MESSAGE = '该任务已经被其他操作修改，请重新加载后再保存'
