// 列表查询参数解析与校验（后端严格模式：非法参数直接 400）

import {
  PAGE_SIZE_MAX,
  SEARCH_MAX_LENGTH,
  SORT_FIELDS,
  SORT_ORDERS,
  TAG_MAX_LENGTH,
  ASSIGNEE_MAX_LENGTH,
  TASK_PRIORITIES,
  TASK_STATUSES,
  type SortField,
  type SortOrder,
  type TaskPriority,
  type TaskQuery,
  type TaskStatus,
} from '@devtask/shared'
import { AppError } from './errors'

function isEnum<T extends string>(value: string, allowed: readonly T[]): value is T {
  return (allowed as readonly string[]).includes(value)
}

function parseParam(params: Record<string, unknown>, key: string): string | undefined {
  const value = params[key]
  if (value === undefined) return undefined
  if (Array.isArray(value)) {
    throw new AppError(400, 'VALIDATION_ERROR', `参数 ${key} 只能出现一次`)
  }
  if (typeof value !== 'string') {
    throw new AppError(400, 'VALIDATION_ERROR', `参数 ${key} 必须是字符串`)
  }
  return value
}

function parsePositiveInt(value: string | undefined, key: string, min: number, max: number): number | undefined {
  if (value === undefined) return undefined
  if (!/^\d+$/.test(value)) {
    throw new AppError(400, 'VALIDATION_ERROR', `参数 ${key} 必须是正整数`)
  }
  const parsed = Number(value)
  if (parsed < min || parsed > max) {
    throw new AppError(400, 'VALIDATION_ERROR', `参数 ${key} 必须在 ${min} 到 ${max} 之间`)
  }
  return parsed
}

export function parseTaskQuery(params: Record<string, unknown>): TaskQuery {
  const query: TaskQuery = {}

  const search = parseParam(params, 'search')
  if (search !== undefined) {
    const trimmed = search.trim()
    if (trimmed.length > SEARCH_MAX_LENGTH) {
      throw new AppError(400, 'VALIDATION_ERROR', `参数 search 长度不能超过 ${SEARCH_MAX_LENGTH}`)
    }
    if (trimmed !== '') query.search = trimmed
  }

  const status = parseParam(params, 'status')
  if (status !== undefined) {
    if (!isEnum<TaskStatus>(status, TASK_STATUSES)) {
      throw new AppError(400, 'VALIDATION_ERROR', `参数 status 必须是 ${TASK_STATUSES.join(' / ')} 之一`)
    }
    query.status = status
  }

  const priority = parseParam(params, 'priority')
  if (priority !== undefined) {
    if (!isEnum<TaskPriority>(priority, TASK_PRIORITIES)) {
      throw new AppError(400, 'VALIDATION_ERROR', `参数 priority 必须是 ${TASK_PRIORITIES.join(' / ')} 之一`)
    }
    query.priority = priority
  }

  const tag = parseParam(params, 'tag')
  if (tag !== undefined) {
    const trimmed = tag.trim()
    if (trimmed === '' || trimmed.length > TAG_MAX_LENGTH) {
      throw new AppError(400, 'VALIDATION_ERROR', `参数 tag 必须是非空字符串且长度不超过 ${TAG_MAX_LENGTH}`)
    }
    query.tag = trimmed
  }

  const assignee = parseParam(params, 'assignee')
  if (assignee !== undefined) {
    const trimmed = assignee.trim()
    if (trimmed.length > ASSIGNEE_MAX_LENGTH) {
      throw new AppError(400, 'VALIDATION_ERROR', `参数 assignee 长度不能超过 ${ASSIGNEE_MAX_LENGTH}`)
    }
    query.assignee = trimmed
  }

  const overdue = parseParam(params, 'overdue')
  if (overdue !== undefined) {
    if (overdue !== 'true' && overdue !== 'false') {
      throw new AppError(400, 'VALIDATION_ERROR', '参数 overdue 必须是 true 或 false')
    }
    query.overdue = overdue === 'true'
  }

  const sort = parseParam(params, 'sort')
  if (sort !== undefined) {
    if (!isEnum<SortField>(sort, SORT_FIELDS)) {
      throw new AppError(400, 'VALIDATION_ERROR', `参数 sort 必须是 ${SORT_FIELDS.join(' / ')} 之一`)
    }
    query.sort = sort
  }

  const order = parseParam(params, 'order')
  if (order !== undefined) {
    if (!isEnum<SortOrder>(order, SORT_ORDERS)) {
      throw new AppError(400, 'VALIDATION_ERROR', '参数 order 必须是 asc 或 desc')
    }
    query.order = order
  }

  const page = parsePositiveInt(parseParam(params, 'page'), 'page', 1, 1_000_000)
  if (page !== undefined) query.page = page

  const pageSize = parsePositiveInt(parseParam(params, 'pageSize'), 'pageSize', 1, PAGE_SIZE_MAX)
  if (pageSize !== undefined) query.pageSize = pageSize

  return query
}
