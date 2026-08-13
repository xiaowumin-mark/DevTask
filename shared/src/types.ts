// DevTask 核心数据类型（前后端共享）

export const TASK_STATUSES = ['todo', 'in-progress', 'done'] as const
export type TaskStatus = (typeof TASK_STATUSES)[number]

export const TASK_PRIORITIES = ['low', 'medium', 'high', 'critical'] as const
export type TaskPriority = (typeof TASK_PRIORITIES)[number]

export const STATUS_LABELS: Record<TaskStatus, string> = {
  todo: '待办',
  'in-progress': '进行中',
  done: '已完成',
}

export const PRIORITY_LABELS: Record<TaskPriority, string> = {
  low: '低',
  medium: '中',
  high: '高',
  critical: '紧急',
}

export const SORT_FIELDS = ['createdAt', 'updatedAt', 'priority', 'dueDate', 'estimatedMinutes'] as const
export type SortField = (typeof SORT_FIELDS)[number]

export const SORT_ORDERS = ['asc', 'desc'] as const
export type SortOrder = (typeof SORT_ORDERS)[number]

export const SORT_FIELD_LABELS: Record<SortField, string> = {
  createdAt: '创建时间',
  updatedAt: '更新时间',
  priority: '优先级',
  dueDate: '截止时间',
  estimatedMinutes: '预计耗时',
}

/** 任务实体。id 由后端生成；version 用于乐观并发控制。 */
export interface Task {
  id: string
  /** 乐观并发控制版本号，每次修改 +1 */
  version: number
  title: string
  description: string
  status: TaskStatus
  priority: TaskPriority
  tags: string[]
  assignee: string | null
  /** ISO 8601 时间字符串 */
  createdAt: string
  /** ISO 8601 时间字符串 */
  updatedAt: string
  /** YYYY-MM-DD 或 null */
  dueDate: string | null
  /** 正整数分钟数或 null */
  estimatedMinutes: number | null
  /** ISO 8601 时间字符串；status 为 done 时非空 */
  completedAt: string | null
}

export interface CreateTaskInput {
  title: string
  description?: string
  status?: TaskStatus
  priority?: TaskPriority
  tags?: string[]
  assignee?: string | null
  dueDate?: string | null
  estimatedMinutes?: number | null
}

export interface UpdateTaskInput {
  /** 客户端持有的旧版本号，后端据此检测并发冲突 */
  version: number
  title?: string
  description?: string
  status?: TaskStatus
  priority?: TaskPriority
  tags?: string[]
  assignee?: string | null
  dueDate?: string | null
  estimatedMinutes?: number | null
}

/** 任务列表查询条件 */
export interface TaskQuery {
  search?: string
  status?: TaskStatus
  priority?: TaskPriority
  tag?: string
  /** 空字符串表示「未分配」 */
  assignee?: string
  overdue?: boolean
  sort?: SortField
  order?: SortOrder
  page?: number
  pageSize?: number
}

export interface Paginated<T> {
  items: T[]
  total: number
  page: number
  pageSize: number
  totalPages: number
}

export interface TaskStats {
  total: number
  byStatus: Record<TaskStatus, number>
  /** 高优先级（high + critical）任务数量 */
  highPriority: number
  /** 已逾期任务数量（未完成且截止日期早于今天） */
  overdue: number
  /** 今日完成任务数量 */
  completedToday: number
  /** 最近修改的 10 条任务 */
  recentTasks: Task[]
}

export interface BatchDeleteInput {
  ids: string[]
}

export interface BatchUpdateInput {
  ids: string[]
  status?: TaskStatus
  priority?: TaskPriority
}

/** 导出文件格式 */
export interface ExportFile {
  format: 'devtask-export'
  version: 1
  exportedAt: string
  count: number
  tasks: Task[]
}

/** SSE 事件载荷 */
export type TaskEvent =
  | { type: 'task.created'; task: Task }
  | { type: 'task.updated'; task: Task }
  | { type: 'task.deleted'; task: Task }
  | { type: 'tasks.imported'; count: number }

export type TaskEventType = TaskEvent['type']

export interface ImportResult {
  imported: number
}
