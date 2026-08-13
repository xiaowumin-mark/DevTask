// 列表状态 <-> URL query 的解析与序列化

import type { LocationQuery } from 'vue-router'
import {
  PAGE_SIZE_DEFAULT,
  SORT_FIELDS,
  SORT_ORDERS,
  TASK_PRIORITIES,
  TASK_STATUSES,
  type SortField,
  type SortOrder,
  type TaskPriority,
  type TaskQuery,
  type TaskStatus,
} from '@devtask/shared'

const DEFAULT_SORT: SortField = 'updatedAt'
const DEFAULT_ORDER: SortOrder = 'desc'
const MAX_PAGE = 1_000_000
const MAX_PAGE_SIZE = 100

function isEnum<T extends string>(value: string, allowed: readonly T[]): value is T {
  return (allowed as readonly string[]).includes(value)
}

function firstParam(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined
  const trimmed = value.trim()
  return trimmed === '' ? undefined : trimmed
}

function parsePositiveInt(value: unknown, fallback: number, max: number): number {
  if (typeof value !== 'string' || !/^\d+$/.test(value)) return fallback
  const parsed = Number(value)
  if (!Number.isInteger(parsed) || parsed < 1) return fallback
  return Math.min(parsed, max)
}

/** 解析 URL query：非法值静默回退默认（前端容错，后端另有严格校验） */
export function parseTaskQuery(raw: LocationQuery): TaskQuery {
  const query: TaskQuery = {}

  const search = firstParam(raw.search)
  if (search !== undefined) query.search = search

  const status = firstParam(raw.status)
  if (status !== undefined && isEnum<TaskStatus>(status, TASK_STATUSES)) query.status = status

  const priority = firstParam(raw.priority)
  if (priority !== undefined && isEnum<TaskPriority>(priority, TASK_PRIORITIES)) {
    query.priority = priority
  }

  const tag = firstParam(raw.tag)
  if (tag !== undefined) query.tag = tag

  const assignee = typeof raw.assignee === 'string' ? raw.assignee.trim() : undefined
  if (assignee !== undefined) query.assignee = assignee

  const overdue = firstParam(raw.overdue)
  if (overdue === 'true') query.overdue = true
  else if (overdue === 'false') query.overdue = false

  const sort = firstParam(raw.sort)
  if (sort !== undefined && isEnum<SortField>(sort, SORT_FIELDS)) query.sort = sort

  const order = firstParam(raw.order)
  if (order !== undefined && isEnum<SortOrder>(order, SORT_ORDERS)) query.order = order

  const page = parsePositiveInt(raw.page, 1, MAX_PAGE)
  if (page !== 1) query.page = page

  const pageSize = parsePositiveInt(raw.pageSize, PAGE_SIZE_DEFAULT, MAX_PAGE_SIZE)
  if (pageSize !== PAGE_SIZE_DEFAULT) query.pageSize = pageSize

  return query
}

/** 序列化为 URL query：省略默认值，保持 URL 干净稳定 */
export function serializeTaskQuery(query: TaskQuery): Record<string, string> {
  const out: Record<string, string> = {}
  if (query.search !== undefined) out.search = query.search
  if (query.status !== undefined) out.status = query.status
  if (query.priority !== undefined) out.priority = query.priority
  if (query.tag !== undefined) out.tag = query.tag
  if (query.assignee !== undefined) out.assignee = query.assignee
  if (query.overdue !== undefined) out.overdue = String(query.overdue)
  if (query.sort !== undefined && query.sort !== DEFAULT_SORT) out.sort = query.sort
  if (query.order !== undefined && query.order !== DEFAULT_ORDER) out.order = query.order
  if (query.page !== undefined && query.page !== 1) out.page = String(query.page)
  if (query.pageSize !== undefined && query.pageSize !== PAGE_SIZE_DEFAULT) {
    out.pageSize = String(query.pageSize)
  }
  return out
}

/** 合并查询对象；resetPage 时清空页码（筛选/搜索/排序变化回到第 1 页） */
export function mergeQuery(current: TaskQuery, patch: Partial<TaskQuery>, resetPage: boolean): TaskQuery {
  const next: TaskQuery = { ...current, ...patch }
  if (resetPage && patch.page === undefined) next.page = undefined
  return next
}

/** 查询对象的稳定键（用于判断是否需要重新拉取）；缺省排序/分页按后端默认值归一化 */
export function queryKey(query: TaskQuery): string {
  return JSON.stringify([
    query.search ?? '',
    query.status ?? '',
    query.priority ?? '',
    query.tag ?? '',
    query.assignee ?? '\u0000',
    query.overdue ?? false,
    query.sort ?? DEFAULT_SORT,
    query.order ?? DEFAULT_ORDER,
    query.page ?? 1,
    query.pageSize ?? PAGE_SIZE_DEFAULT,
  ])
}
