import { describe, expect, it } from 'vitest'
import {
  formatDate,
  formatDateTime,
  isOverdue,
  isToday,
  isValidDateOnly,
  isValidDateTime,
  nowIso,
  startOfDay,
  toDateOnly,
} from '../src/dates'
import { makeTask } from './helpers'

describe('isValidDateTime', () => {
  it('接受带时间的 ISO 8601 字符串', () => {
    expect(isValidDateTime('2024-06-01T08:00:00.000Z')).toBe(true)
    expect(isValidDateTime(nowIso())).toBe(true)
  })

  it('拒绝纯日期与非法值', () => {
    expect(isValidDateTime('2024-06-01')).toBe(false)
    expect(isValidDateTime('not-a-date')).toBe(false)
    expect(isValidDateTime(12345)).toBe(false)
    expect(isValidDateTime(null)).toBe(false)
  })
})

describe('isValidDateOnly', () => {
  it('接受合法日历日期', () => {
    expect(isValidDateOnly('2024-01-31')).toBe(true)
    expect(isValidDateOnly('2024-02-29')).toBe(true) // 闰年
  })

  it('拒绝不存在的日历日期', () => {
    expect(isValidDateOnly('2024-02-30')).toBe(false)
    expect(isValidDateOnly('2023-02-29')).toBe(false) // 非闰年
    expect(isValidDateOnly('2024-13-01')).toBe(false)
  })

  it('拒绝格式错误', () => {
    expect(isValidDateOnly('2024-1-1')).toBe(false)
    expect(isValidDateOnly('20240101')).toBe(false)
    expect(isValidDateOnly('')).toBe(false)
  })
})

describe('isToday', () => {
  it('判断时间是否落在今天（本地时区）', () => {
    const now = new Date(2024, 5, 15, 12, 0, 0)
    expect(isToday(new Date(2024, 5, 15, 0, 1).toISOString(), now)).toBe(true)
    expect(isToday(new Date(2024, 5, 14, 23, 59).toISOString(), now)).toBe(false)
    expect(isToday('bad value', now)).toBe(false)
  })
})

describe('isOverdue', () => {
  it('未完成任务且截止日期早于今天 -> 逾期', () => {
    const task = makeTask({ status: 'todo', dueDate: '2024-06-14' })
    expect(isOverdue(task, new Date(2024, 5, 15, 12, 0))).toBe(true)
  })

  it('截止日期为今天不算逾期', () => {
    const task = makeTask({ status: 'in-progress', dueDate: '2024-06-15' })
    expect(isOverdue(task, new Date(2024, 5, 15, 12, 0))).toBe(false)
  })

  it('已完成任务不算逾期', () => {
    const task = makeTask({ status: 'done', dueDate: '2024-06-01' })
    expect(isOverdue(task, new Date(2024, 5, 15, 12, 0))).toBe(false)
  })

  it('无截止日期不算逾期', () => {
    const task = makeTask({ status: 'todo', dueDate: null })
    expect(isOverdue(task, new Date(2024, 5, 15, 12, 0))).toBe(false)
  })

  it('非法截止日期不算逾期', () => {
    const task = makeTask({ status: 'todo', dueDate: 'not-a-date' })
    expect(isOverdue(task, new Date(2024, 5, 15, 12, 0))).toBe(false)
  })
})

describe('格式化函数', () => {
  it('toDateOnly / formatDate 输出 YYYY-MM-DD', () => {
    const date = new Date(2024, 0, 5, 10, 30)
    expect(toDateOnly(date)).toBe('2024-01-05')
    expect(formatDate('2024-01-05T10:30:00.000Z')).toBe('2024-01-05')
    expect(formatDate('2024-01-05')).toBe('2024-01-05')
  })

  it('formatDateTime 输出 YYYY-MM-DD HH:mm', () => {
    const date = new Date(2024, 0, 5, 9, 7)
    expect(formatDateTime(date.toISOString())).toBe('2024-01-05 09:07')
  })

  it('startOfDay 归零时分秒', () => {
    const day = startOfDay(new Date(2024, 5, 15, 23, 59, 59, 999))
    expect(day.getHours()).toBe(0)
    expect(day.getMinutes()).toBe(0)
  })
})
