// 任务相关 API

import { request } from './client'
import type {
  BatchDeleteInput,
  BatchUpdateInput,
  CreateTaskInput,
  Paginated,
  Task,
  TaskQuery,
  UpdateTaskInput,
} from '@devtask/shared'

function buildQueryString(query: TaskQuery): string {
  const params = new URLSearchParams()
  if (query.search !== undefined) params.set('search', query.search)
  if (query.status !== undefined) params.set('status', query.status)
  if (query.priority !== undefined) params.set('priority', query.priority)
  if (query.tag !== undefined) params.set('tag', query.tag)
  if (query.assignee !== undefined) params.set('assignee', query.assignee)
  if (query.overdue !== undefined) params.set('overdue', String(query.overdue))
  if (query.sort !== undefined) params.set('sort', query.sort)
  if (query.order !== undefined) params.set('order', query.order)
  if (query.page !== undefined) params.set('page', String(query.page))
  if (query.pageSize !== undefined) params.set('pageSize', String(query.pageSize))
  const qs = params.toString()
  return qs === '' ? '' : `?${qs}`
}

export function listTasks(query: TaskQuery): Promise<Paginated<Task>> {
  return request(`/api/tasks${buildQueryString(query)}`)
}

export function getTask(id: string): Promise<Task> {
  return request(`/api/tasks/${encodeURIComponent(id)}`)
}

export function createTask(input: CreateTaskInput): Promise<Task> {
  return request('/api/tasks', { method: 'POST', body: input })
}

export function updateTask(id: string, input: UpdateTaskInput): Promise<Task> {
  return request(`/api/tasks/${encodeURIComponent(id)}`, { method: 'PUT', body: input })
}

export function deleteTask(id: string): Promise<{ id: string }> {
  return request(`/api/tasks/${encodeURIComponent(id)}`, { method: 'DELETE' })
}

export function batchDeleteTasks(input: BatchDeleteInput): Promise<{ deleted: number }> {
  return request('/api/tasks/batch-delete', { method: 'POST', body: input })
}

export function batchUpdateTasks(input: BatchUpdateInput): Promise<{ updated: number }> {
  return request('/api/tasks/batch-update', { method: 'POST', body: input })
}
