// 导入数据解析：parse -> validate -> normalize（全部在内存中完成，验证失败不落盘）

import type { ExportFile, Task, TaskPriority, TaskStatus } from './types'
import { IMPORT_TASKS_MAX, ID_MAX_LENGTH } from './constants'
import { isValidDateTime, nowIso } from './dates'
import {
  validateAssignee,
  validateDescription,
  validateDueDate,
  validateEstimatedMinutes,
  validatePriority,
  validateStatus,
  validateTags,
  validateTitle,
} from './validation'

export interface ImportIssue {
  /** 从 0 开始的任务序号 */
  index: number
  path: string
  message: string
}

const MAX_COLLECTED_ISSUES = 50

function isValidId(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0 && value.trim().length <= ID_MAX_LENGTH
}

function isValidVersion(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1
}

function validateDateTimeField(
  value: unknown,
  path: string,
  now: string,
): { ok: true; value: string } | { ok: false; message: string } {
  if (value === undefined || value === null) return { ok: true, value: now }
  if (!isValidDateTime(value)) {
    return { ok: false, message: `${path} 必须是 ISO 8601 时间字符串（如 2024-06-01T08:00:00.000Z）` }
  }
  return { ok: true, value }
}

/**
 * 归一化单条导入任务：
 * - 缺失字段使用默认值（title / id 必填）
 * - 字段存在但类型/取值非法 -> 报错并给出字段路径
 * - 一致性修复：updatedAt >= createdAt；done 必须有 completedAt，非 done 清空 completedAt
 */
export function normalizeTaskForImport(
  raw: unknown,
  index: number,
  now: string = nowIso(),
): { ok: true; value: Task } | { ok: false; issues: ImportIssue[] } {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return { ok: false, issues: [{ index, path: '', message: '任务必须是对象' }] }
  }
  const body = raw as Record<string, unknown>
  const issues: ImportIssue[] = []
  const add = (path: string, message: string) => issues.push({ index, path, message })

  if (!isValidId(body.id)) {
    add('id', `id 必须是非空字符串且长度不超过 ${ID_MAX_LENGTH}`)
  }
  if (body.version !== undefined && !isValidVersion(body.version)) {
    add('version', 'version 必须是正整数')
  }

  const title = validateTitle(body.title)
  if (!title.ok) for (const issue of title.issues) add(issue.path, issue.message)

  const description = validateDescription(body.description)
  if (!description.ok) for (const issue of description.issues) add(issue.path, issue.message)

  const status =
    body.status === undefined ? { ok: true as const, value: 'todo' as TaskStatus } : validateStatus(body.status)
  if (!status.ok) for (const issue of status.issues) add(issue.path, issue.message)

  const priority =
    body.priority === undefined
      ? { ok: true as const, value: 'medium' as TaskPriority }
      : validatePriority(body.priority)
  if (!priority.ok) for (const issue of priority.issues) add(issue.path, issue.message)

  const tags = validateTags(body.tags)
  if (!tags.ok) for (const issue of tags.issues) add(issue.path, issue.message)

  const assignee = validateAssignee(body.assignee)
  if (!assignee.ok) for (const issue of assignee.issues) add(issue.path, issue.message)

  const dueDate = validateDueDate(body.dueDate)
  if (!dueDate.ok) for (const issue of dueDate.issues) add(issue.path, issue.message)

  const estimatedMinutes = validateEstimatedMinutes(body.estimatedMinutes)
  if (!estimatedMinutes.ok) for (const issue of estimatedMinutes.issues) add(issue.path, issue.message)

  const createdAt = validateDateTimeField(body.createdAt, 'createdAt', now)
  if (!createdAt.ok) add('createdAt', createdAt.message)

  const updatedAt = validateDateTimeField(body.updatedAt, 'updatedAt', now)
  if (!updatedAt.ok) add('updatedAt', updatedAt.message)

  let completedAtValue: string | null = null
  if (body.completedAt !== undefined && body.completedAt !== null) {
    const completedAt = validateDateTimeField(body.completedAt, 'completedAt', now)
    if (!completedAt.ok) add('completedAt', completedAt.message)
    else completedAtValue = completedAt.value
  }

  if (issues.length > 0) return { ok: false, issues }

  // 全部合法 -> 归一化（此处所有字段已通过校验，条件表达式仅为满足类型收窄）
  const task: Task = {
    id: (body.id as string).trim(),
    version: isValidVersion(body.version) ? (body.version as number) : 1,
    title: title.ok ? title.value : '',
    description: description.ok ? description.value : '',
    status: status.ok ? status.value : 'todo',
    priority: priority.ok ? priority.value : 'medium',
    tags: tags.ok ? tags.value : [],
    assignee: assignee.ok ? assignee.value : null,
    createdAt: createdAt.ok ? createdAt.value : now,
    updatedAt: updatedAt.ok ? updatedAt.value : now,
    dueDate: dueDate.ok ? dueDate.value : null,
    estimatedMinutes: estimatedMinutes.ok ? estimatedMinutes.value : null,
    completedAt: completedAtValue,
  }

  if (Date.parse(task.updatedAt) < Date.parse(task.createdAt)) {
    task.updatedAt = task.createdAt
  }
  if (task.status === 'done') {
    if (task.completedAt === null) task.completedAt = task.updatedAt
  } else {
    task.completedAt = null
  }
  return { ok: true, value: task }
}

function toIndexedMessage(issue: ImportIssue): string {
  return `第 ${issue.index + 1} 条数据: ${issue.path === '' ? '' : `${issue.path} `}${issue.message}`
}

/**
 * 校验整个导入文件（parse 之后的 validate + normalize 阶段）。
 * 同时兼容 { success: true, data: {...} } 包裹格式与裸格式。
 * 失败时返回人类可读、带数据序号的问题列表。
 */
export function validateExportFile(
  raw: unknown,
): { ok: true; value: ExportFile } | { ok: false; issues: string[] } {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return { ok: false, issues: ['导入内容必须是 JSON 对象'] }
  }
  const outer = raw as Record<string, unknown>
  const data =
    outer.success === true && outer.data !== undefined && outer.data !== null ? outer.data : raw

  if (typeof data !== 'object' || data === null || Array.isArray(data)) {
    return { ok: false, issues: ['导入内容必须包含 tasks 数组'] }
  }
  const file = data as Record<string, unknown>
  if (file.format !== undefined && file.format !== 'devtask-export') {
    return { ok: false, issues: [`不支持的导出格式: ${String(file.format)}`] }
  }
  if (!Array.isArray(file.tasks)) {
    return { ok: false, issues: ['tasks 必须是数组'] }
  }
  if (file.tasks.length > IMPORT_TASKS_MAX) {
    return { ok: false, issues: [`任务数量超过上限 ${IMPORT_TASKS_MAX}`] }
  }

  const now = nowIso()
  const tasks: Task[] = []
  const idIndex = new Map<string, number>()
  const issues: string[] = []

  file.tasks.forEach((item, index) => {
    if (issues.length > MAX_COLLECTED_ISSUES) return
    const result = normalizeTaskForImport(item, index, now)
    if (!result.ok) {
      for (const issue of result.issues) {
        issues.push(toIndexedMessage(issue))
        if (issues.length > MAX_COLLECTED_ISSUES) {
          issues.push('（问题过多，已截断）')
          return
        }
      }
      return
    }
    const task = result.value
    const previous = idIndex.get(task.id)
    if (previous !== undefined) {
      issues.push(
        `第 ${index + 1} 条数据的 id 与第 ${previous + 1} 条重复: "${task.id}"`,
      )
      return
    }
    idIndex.set(task.id, index)
    tasks.push(task)
  })

  if (issues.length > 0) return { ok: false, issues }

  const exportedAt =
    typeof file.exportedAt === 'string' && isValidDateTime(file.exportedAt) ? file.exportedAt : now
  return {
    ok: true,
    value: {
      format: 'devtask-export',
      version: 1,
      exportedAt,
      count: tasks.length,
      tasks,
    },
  }
}
