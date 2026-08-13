// 日期时间工具函数（前后端共享，均按本地时区理解日历日期）

import type { Task } from './types'

const DATE_ONLY_RE = /^\d{4}-\d{2}-\d{2}$/

export function nowIso(): string {
  return new Date().toISOString()
}

/** 是否是合法的 ISO 8601 时间字符串（要求带时间部分） */
export function isValidDateTime(value: unknown): value is string {
  if (typeof value !== 'string') return false
  if (value.length < 15 || value.length > 40) return false
  if (!value.includes('T')) return false
  return !Number.isNaN(Date.parse(value))
}

/** 是否是合法的 YYYY-MM-DD 日历日期（会校验真实日历，如 2024-02-30 非法） */
export function isValidDateOnly(value: unknown): value is string {
  if (typeof value !== 'string' || !DATE_ONLY_RE.test(value)) return false
  const [year, month, day] = value.split('-').map(Number)
  const date = new Date(year, month - 1, day)
  return (
    date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day
  )
}

/** Date -> 本地时区的 YYYY-MM-DD */
export function toDateOnly(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

/** YYYY-MM-DD -> 本地时区的 Date（当天 00:00） */
export function parseDateOnly(value: string): Date {
  const [year, month, day] = value.split('-').map(Number)
  return new Date(year, month - 1, day)
}

export function startOfDay(date: Date): Date {
  const result = new Date(date)
  result.setHours(0, 0, 0, 0)
  return result
}

export function isSameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  )
}

/** 某个 ISO 时间是否落在「今天」（本地时区） */
export function isToday(value: string, now: Date = new Date()): boolean {
  const time = Date.parse(value)
  if (Number.isNaN(time)) return false
  return isSameDay(new Date(time), now)
}

/**
 * 逾期判断：未完成 且 截止日期早于今天（截止日期为今天不算逾期）。
 */
export function isOverdue(task: Pick<Task, 'status' | 'dueDate'>, now: Date = new Date()): boolean {
  if (task.status === 'done') return false
  if (task.dueDate === null) return false
  if (!isValidDateOnly(task.dueDate)) return false
  const due = parseDateOnly(task.dueDate)
  return due.getTime() < startOfDay(now).getTime()
}

/** 将任意合法的日期/时间字符串格式化为 YYYY-MM-DD 展示 */
export function formatDate(value: string): string {
  const time = Date.parse(value)
  if (Number.isNaN(time)) return value
  return toDateOnly(new Date(time))
}

/** 将任意合法的时间字符串格式化为 YYYY-MM-DD HH:mm 展示 */
export function formatDateTime(value: string): string {
  const time = Date.parse(value)
  if (Number.isNaN(time)) return value
  const date = new Date(time)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${toDateOnly(date)} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}
