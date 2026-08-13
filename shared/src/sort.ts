// 任务排序比较器（纯函数，后端排序与测试共用）

import type { SortField, SortOrder, Task, TaskPriority } from './types'

export const PRIORITY_WEIGHT: Record<TaskPriority, number> = {
  low: 0,
  medium: 1,
  high: 2,
  critical: 3,
}

function timeOf(value: string | null): number {
  if (value === null) return Number.POSITIVE_INFINITY
  const parsed = Date.parse(value)
  return Number.isNaN(parsed) ? Number.POSITIVE_INFINITY : parsed
}

/**
 * 稳定排序比较器。
 * - 空 dueDate / estimatedMinutes 始终排在最后（与升降序无关）
 * - 相等时按 id 字典序兜底，保证排序稳定
 */
export function compareTasks(a: Task, b: Task, field: SortField, order: SortOrder): number {
  const direction = order === 'asc' ? 1 : -1

  if (field === 'dueDate') {
    if (a.dueDate === null && b.dueDate === null) return a.id.localeCompare(b.id)
    if (a.dueDate === null) return 1
    if (b.dueDate === null) return -1
    const result = a.dueDate.localeCompare(b.dueDate)
    return result === 0 ? a.id.localeCompare(b.id) : result * direction
  }

  if (field === 'estimatedMinutes') {
    if (a.estimatedMinutes === null && b.estimatedMinutes === null) return a.id.localeCompare(b.id)
    if (a.estimatedMinutes === null) return 1
    if (b.estimatedMinutes === null) return -1
    const result = a.estimatedMinutes - b.estimatedMinutes
    return result === 0 ? a.id.localeCompare(b.id) : result * direction
  }

  let base: number
  switch (field) {
    case 'priority':
      base = PRIORITY_WEIGHT[a.priority] - PRIORITY_WEIGHT[b.priority]
      break
    case 'createdAt':
      base = timeOf(a.createdAt) - timeOf(b.createdAt)
      break
    case 'updatedAt':
      base = timeOf(a.updatedAt) - timeOf(b.updatedAt)
      break
    default: {
      const exhaustive: never = field
      throw new Error(`未知排序字段: ${String(exhaustive)}`)
    }
  }
  return base === 0 ? a.id.localeCompare(b.id) : base * direction
}

/** 返回排序后的新数组，不修改入参 */
export function sortTasks(tasks: readonly Task[], field: SortField, order: SortOrder): Task[] {
  return [...tasks].sort((a, b) => compareTasks(a, b, field, order))
}
