import { describe, expect, it } from 'vitest'
import { matchesTaskFilters } from '../src/filter'
import { makeTask } from './helpers'

describe('matchesTaskFilters', () => {
  it('无条件时全部匹配', () => {
    expect(matchesTaskFilters(makeTask(), {})).toBe(true)
  })

  it('search 对标题/描述/tag/assignee 做大小写不敏感匹配', () => {
    const byTitle = makeTask({ title: '修复登录 Bug' })
    const byDescription = makeTask({ description: '包含 E2E 关键字' })
    const byTag = makeTask({ tags: ['performance'] })
    const byAssignee = makeTask({ assignee: '张伟' })
    expect(matchesTaskFilters(byTitle, { search: 'bug' })).toBe(true)
    expect(matchesTaskFilters(byDescription, { search: 'e2e' })).toBe(true)
    expect(matchesTaskFilters(byTag, { search: 'PERF' })).toBe(true)
    expect(matchesTaskFilters(byAssignee, { search: '张' })).toBe(true)
    expect(matchesTaskFilters(byTitle, { search: '不存在' })).toBe(false)
  })

  it('status / priority / tag 精确匹配', () => {
    const task = makeTask({ status: 'in-progress', priority: 'high', tags: ['api', 'bug'] })
    expect(matchesTaskFilters(task, { status: 'in-progress' })).toBe(true)
    expect(matchesTaskFilters(task, { status: 'done' })).toBe(false)
    expect(matchesTaskFilters(task, { priority: 'high' })).toBe(true)
    expect(matchesTaskFilters(task, { priority: 'low' })).toBe(false)
    expect(matchesTaskFilters(task, { tag: 'api' })).toBe(true)
    expect(matchesTaskFilters(task, { tag: 'ui' })).toBe(false)
  })

  it('assignee 支持精确匹配与「未分配」（空字符串）', () => {
    const assigned = makeTask({ assignee: '李娜' })
    const unassigned = makeTask({ assignee: null })
    expect(matchesTaskFilters(assigned, { assignee: '李娜' })).toBe(true)
    expect(matchesTaskFilters(assigned, { assignee: '张伟' })).toBe(false)
    expect(matchesTaskFilters(assigned, { assignee: '' })).toBe(false)
    expect(matchesTaskFilters(unassigned, { assignee: '' })).toBe(true)
    expect(matchesTaskFilters(unassigned, { assignee: '李娜' })).toBe(false)
  })

  it('overdue 筛选', () => {
    const overdue = makeTask({ status: 'todo', dueDate: '2024-06-01' })
    const notOverdue = makeTask({ status: 'todo', dueDate: '2024-06-30' })
    const done = makeTask({ status: 'done', dueDate: '2024-06-01' })
    const now = new Date(2024, 5, 15, 12, 0)
    expect(matchesTaskFilters(overdue, { overdue: true }, now)).toBe(true)
    expect(matchesTaskFilters(notOverdue, { overdue: true }, now)).toBe(false)
    expect(matchesTaskFilters(done, { overdue: true }, now)).toBe(false)
    expect(matchesTaskFilters(notOverdue, { overdue: false }, now)).toBe(true)
  })

  it('多条件组合为 AND 语义', () => {
    const task = makeTask({
      title: '修复看板拖拽 bug',
      status: 'in-progress',
      priority: 'critical',
      tags: ['frontend', 'bug'],
      assignee: '王强',
      dueDate: '2024-06-01',
    })
    const now = new Date(2024, 5, 15, 12, 0)
    const filters = {
      search: '拖拽',
      status: 'in-progress' as const,
      priority: 'critical' as const,
      tag: 'frontend',
      assignee: '王强',
      overdue: true,
    }
    expect(matchesTaskFilters(task, filters, now)).toBe(true)
    expect(matchesTaskFilters(task, { ...filters, tag: 'backend' }, now)).toBe(false)
  })
})
