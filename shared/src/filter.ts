// 任务列表筛选（纯函数，后端查询与测试共用）

import type { Task, TaskPriority, TaskStatus } from './types'
import { isOverdue } from './dates'

export interface TaskFilters {
  search?: string
  status?: TaskStatus
  priority?: TaskPriority
  tag?: string
  /** 空字符串表示筛选「未分配」任务 */
  assignee?: string
  overdue?: boolean
}

/**
 * 判断任务是否满足全部筛选条件。
 * search 对 title / description / tags / assignee 做大小写不敏感的子串匹配。
 */
export function matchesTaskFilters(task: Task, filters: TaskFilters, now: Date = new Date()): boolean {
  if (filters.status !== undefined && task.status !== filters.status) return false
  if (filters.priority !== undefined && task.priority !== filters.priority) return false
  if (filters.tag !== undefined && !task.tags.includes(filters.tag)) return false

  if (filters.assignee !== undefined) {
    if (filters.assignee === '') {
      if (task.assignee !== null) return false
    } else if (task.assignee !== filters.assignee) {
      return false
    }
  }

  if (filters.overdue !== undefined && isOverdue(task, now) !== filters.overdue) return false

  const search = filters.search?.trim().toLowerCase()
  if (search !== undefined && search !== '') {
    const haystack = [task.title, task.description, task.assignee ?? '', ...task.tags]
      .join('\n')
      .toLowerCase()
    if (!haystack.includes(search)) return false
  }

  return true
}
