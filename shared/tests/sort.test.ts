import { describe, expect, it } from 'vitest'
import { compareTasks, sortTasks } from '../src/sort'
import { makeTask } from './helpers'

const tasks = [
  makeTask({ id: 'a', priority: 'low', createdAt: '2024-06-03T00:00:00.000Z', updatedAt: '2024-06-10T00:00:00.000Z', dueDate: '2024-06-20', estimatedMinutes: 120 }),
  makeTask({ id: 'b', priority: 'critical', createdAt: '2024-06-01T00:00:00.000Z', updatedAt: '2024-06-11T00:00:00.000Z', dueDate: null, estimatedMinutes: null }),
  makeTask({ id: 'c', priority: 'high', createdAt: '2024-06-02T00:00:00.000Z', updatedAt: '2024-06-12T00:00:00.000Z', dueDate: '2024-06-15', estimatedMinutes: 30 }),
  makeTask({ id: 'd', priority: 'medium', createdAt: '2024-06-02T00:00:00.000Z', updatedAt: '2024-06-09T00:00:00.000Z', dueDate: null, estimatedMinutes: 480 }),
]

describe('sortTasks / compareTasks', () => {
  it('按优先级升序：low < medium < high < critical', () => {
    const sorted = sortTasks(tasks, 'priority', 'asc')
    expect(sorted.map((t) => t.id)).toEqual(['a', 'd', 'c', 'b'])
  })

  it('按优先级降序：critical 在最前', () => {
    const sorted = sortTasks(tasks, 'priority', 'desc')
    expect(sorted.map((t) => t.id)).toEqual(['b', 'c', 'd', 'a'])
  })

  it('按创建时间排序（同时间用 id 兜底保持稳定）', () => {
    const sorted = sortTasks(tasks, 'createdAt', 'asc')
    expect(sorted.map((t) => t.id)).toEqual(['b', 'c', 'd', 'a'])
    const desc = sortTasks(tasks, 'createdAt', 'desc')
    expect(desc.map((t) => t.id)).toEqual(['a', 'c', 'd', 'b'])
  })

  it('按截止时间排序时 null 始终排在最后（与升降序无关）', () => {
    const asc = sortTasks(tasks, 'dueDate', 'asc')
    expect(asc.map((t) => t.id)).toEqual(['c', 'a', 'b', 'd'])
    const desc = sortTasks(tasks, 'dueDate', 'desc')
    expect(desc.map((t) => t.id)).toEqual(['a', 'c', 'b', 'd'])
  })

  it('按预计耗时排序时 null 始终排在最后', () => {
    const asc = sortTasks(tasks, 'estimatedMinutes', 'asc')
    expect(asc.map((t) => t.id)).toEqual(['c', 'a', 'd', 'b'])
    const desc = sortTasks(tasks, 'estimatedMinutes', 'desc')
    expect(desc.map((t) => t.id)).toEqual(['d', 'a', 'c', 'b'])
  })

  it('sortTasks 不修改原数组', () => {
    const before = tasks.map((t) => t.id)
    sortTasks(tasks, 'updatedAt', 'asc')
    expect(tasks.map((t) => t.id)).toEqual(before)
  })

  it('compareTasks 对同 id 且其余全相等返回 0', () => {
    const a = makeTask({ id: 'same', priority: 'low' })
    const b = makeTask({ id: 'same', priority: 'low' })
    expect(compareTasks(a, b, 'priority', 'asc')).toBe(0)
  })
})
