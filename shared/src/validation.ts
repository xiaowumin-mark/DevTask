// 输入校验（前后端共用：前端用于即时提示，后端用于最终把关）

import type { CreateTaskInput, TaskPriority, TaskStatus, UpdateTaskInput } from './types'
import { TASK_PRIORITIES, TASK_STATUSES } from './types'
import {
  ASSIGNEE_MAX_LENGTH,
  ESTIMATED_MINUTES_MAX,
  TAG_MAX_LENGTH,
  TAGS_MAX_COUNT,
  TITLE_MAX_LENGTH,
} from './constants'
import { isValidDateOnly } from './dates'

export interface ValidationIssue {
  path: string
  message: string
}

export interface ValidationOk<T> {
  ok: true
  value: T
}

export interface ValidationFail {
  ok: false
  issues: ValidationIssue[]
}

export type ValidationResult<T> = ValidationOk<T> | ValidationFail

export function ok<T>(value: T): ValidationOk<T> {
  return { ok: true, value }
}

export function fail(path: string, message: string): ValidationFail {
  return { ok: false, issues: [{ path, message }] }
}

export function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0
}

export function validateTitle(value: unknown): ValidationResult<string> {
  if (typeof value !== 'string') return fail('title', '标题必须是字符串')
  const trimmed = value.trim()
  if (trimmed.length === 0) return fail('title', '标题不能为空')
  if (trimmed.length > TITLE_MAX_LENGTH) {
    return fail('title', `标题长度不能超过 ${TITLE_MAX_LENGTH} 个字符`)
  }
  return ok(trimmed)
}

export function validateDescription(value: unknown): ValidationResult<string> {
  if (value === undefined || value === null) return ok('')
  if (typeof value !== 'string') return fail('description', '描述必须是字符串')
  return ok(value.trim())
}

export function validateStatus(value: unknown): ValidationResult<TaskStatus> {
  if (typeof value !== 'string' || !(TASK_STATUSES as readonly string[]).includes(value)) {
    return fail('status', `status 必须是 ${TASK_STATUSES.join(' / ')} 之一`)
  }
  return ok(value as TaskStatus)
}

export function validatePriority(value: unknown): ValidationResult<TaskPriority> {
  if (typeof value !== 'string' || !(TASK_PRIORITIES as readonly string[]).includes(value)) {
    return fail('priority', `priority 必须是 ${TASK_PRIORITIES.join(' / ')} 之一`)
  }
  return ok(value as TaskPriority)
}

/**
 * tags 校验：
 * - 必须是字符串数组（缺省视为 []）
 * - 每个 tag 去空格后非空、长度 <= TAG_MAX_LENGTH
 * - 不允许重复（大小写不敏感）
 * - 数量不超过 TAGS_MAX_COUNT
 */
export function validateTags(value: unknown): ValidationResult<string[]> {
  if (value === undefined || value === null) return ok([])
  if (!Array.isArray(value)) return fail('tags', 'tags 必须是字符串数组')

  const issues: ValidationIssue[] = []
  const seen = new Set<string>()
  const tags: string[] = []

  value.forEach((item, index) => {
    if (typeof item !== 'string') {
      issues.push({ path: `tags[${index}]`, message: 'tag 必须是字符串' })
      return
    }
    const tag = item.trim()
    if (tag === '') {
      issues.push({ path: `tags[${index}]`, message: 'tag 不能为空字符串' })
      return
    }
    if (tag.length > TAG_MAX_LENGTH) {
      issues.push({ path: `tags[${index}]`, message: `tag 长度不能超过 ${TAG_MAX_LENGTH} 个字符` })
      return
    }
    if (seen.has(tag.toLowerCase())) {
      issues.push({ path: `tags[${index}]`, message: `tag 重复: "${tag}"` })
      return
    }
    seen.add(tag.toLowerCase())
    tags.push(tag)
  })

  if (tags.length > TAGS_MAX_COUNT) {
    issues.push({ path: 'tags', message: `tags 数量不能超过 ${TAGS_MAX_COUNT} 个` })
  }
  if (issues.length > 0) return { ok: false, issues }
  return ok(tags)
}

export function validateAssignee(value: unknown): ValidationResult<string | null> {
  if (value === undefined || value === null) return ok(null)
  if (typeof value !== 'string') return fail('assignee', 'assignee 必须是字符串或 null')
  const trimmed = value.trim()
  if (trimmed === '') return ok(null)
  if (trimmed.length > ASSIGNEE_MAX_LENGTH) {
    return fail('assignee', `assignee 长度不能超过 ${ASSIGNEE_MAX_LENGTH} 个字符`)
  }
  return ok(trimmed)
}

export function validateDueDate(value: unknown): ValidationResult<string | null> {
  if (value === undefined || value === null || value === '') return ok(null)
  if (typeof value !== 'string') {
    return fail('dueDate', 'dueDate 必须是 YYYY-MM-DD 格式的字符串或 null')
  }
  if (!isValidDateOnly(value)) {
    return fail('dueDate', 'dueDate 必须是合法的日期（YYYY-MM-DD）')
  }
  return ok(value)
}

export function validateEstimatedMinutes(value: unknown): ValidationResult<number | null> {
  if (value === undefined || value === null || value === '') return ok(null)
  if (typeof value !== 'number' || !Number.isInteger(value) || value <= 0) {
    return fail('estimatedMinutes', 'estimatedMinutes 必须是正整数或 null')
  }
  if (value > ESTIMATED_MINUTES_MAX) {
    return fail('estimatedMinutes', `estimatedMinutes 不能超过 ${ESTIMATED_MINUTES_MAX}`)
  }
  return ok(value)
}

/** 校验创建任务输入；合法时返回归一化后的输入（trim、补默认值） */
export function validateCreateTaskInput(raw: unknown): ValidationResult<CreateTaskInput> {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return fail('body', '请求体必须是对象')
  }
  const body = raw as Record<string, unknown>

  const title = validateTitle(body.title)
  if (!title.ok) return title
  const description = validateDescription(body.description)
  if (!description.ok) return description
  const status = body.status === undefined ? ok<TaskStatus>('todo') : validateStatus(body.status)
  if (!status.ok) return status
  const priority =
    body.priority === undefined ? ok<TaskPriority>('medium') : validatePriority(body.priority)
  if (!priority.ok) return priority
  const tags = validateTags(body.tags)
  if (!tags.ok) return tags
  const assignee = validateAssignee(body.assignee)
  if (!assignee.ok) return assignee
  const dueDate = validateDueDate(body.dueDate)
  if (!dueDate.ok) return dueDate
  const estimatedMinutes = validateEstimatedMinutes(body.estimatedMinutes)
  if (!estimatedMinutes.ok) return estimatedMinutes

  return ok({
    title: title.value,
    description: description.value,
    status: status.value,
    priority: priority.value,
    tags: tags.value,
    assignee: assignee.value,
    dueDate: dueDate.value,
    estimatedMinutes: estimatedMinutes.value,
  })
}

const UPDATE_FIELDS = [
  'title',
  'description',
  'status',
  'priority',
  'tags',
  'assignee',
  'dueDate',
  'estimatedMinutes',
] as const

/** 校验更新任务输入：version 必填（并发控制），其余字段可选，但至少要有一个字段 */
export function validateUpdateTaskInput(raw: unknown): ValidationResult<UpdateTaskInput> {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return fail('body', '请求体必须是对象')
  }
  const body = raw as Record<string, unknown>

  if (typeof body.version !== 'number' || !Number.isInteger(body.version) || body.version <= 0) {
    return fail('version', 'version 必须是正整数，用于并发控制')
  }

  const has = (key: string) => Object.prototype.hasOwnProperty.call(body, key)
  const provided = UPDATE_FIELDS.filter((key) => has(key))
  if (provided.length === 0) {
    return fail('body', '至少需要提供一个要修改的字段')
  }

  const result: UpdateTaskInput = { version: body.version }
  if (has('title')) {
    const r = validateTitle(body.title)
    if (!r.ok) return r
    result.title = r.value
  }
  if (has('description')) {
    const r = validateDescription(body.description)
    if (!r.ok) return r
    result.description = r.value
  }
  if (has('status')) {
    const r = validateStatus(body.status)
    if (!r.ok) return r
    result.status = r.value
  }
  if (has('priority')) {
    const r = validatePriority(body.priority)
    if (!r.ok) return r
    result.priority = r.value
  }
  if (has('tags')) {
    const r = validateTags(body.tags)
    if (!r.ok) return r
    result.tags = r.value
  }
  if (has('assignee')) {
    const r = validateAssignee(body.assignee)
    if (!r.ok) return r
    result.assignee = r.value
  }
  if (has('dueDate')) {
    const r = validateDueDate(body.dueDate)
    if (!r.ok) return r
    result.dueDate = r.value
  }
  if (has('estimatedMinutes')) {
    const r = validateEstimatedMinutes(body.estimatedMinutes)
    if (!r.ok) return r
    result.estimatedMinutes = r.value
  }
  return ok(result)
}
