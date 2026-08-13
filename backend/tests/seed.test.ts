import { describe, expect, it } from 'vitest'
import type { Task } from '@devtask/shared'
import { generateSeedTasks } from '../src/db/seed'

describe('generateSeedTasks', () => {
  it('生成指定数量的任务且 id 唯一', () => {
    const tasks = generateSeedTasks(1000, 42)
    expect(tasks).toHaveLength(1000)
    const ids = new Set(tasks.map((t) => t.id))
    expect(ids.size).toBe(1000)
  })

  it('字段取值全部合法', () => {
    const tasks = generateSeedTasks(500, 7)
    const statuses = new Set(['todo', 'in-progress', 'done'])
    const priorities = new Set(['low', 'medium', 'high', 'critical'])
    for (const task of tasks) {
      expect(statuses.has(task.status)).toBe(true)
      expect(priorities.has(task.priority)).toBe(true)
      expect(task.title.trim().length).toBeGreaterThan(0)
      expect(task.version).toBe(1)
      expect(Number.isNaN(Date.parse(task.createdAt))).toBe(false)
      expect(Number.isNaN(Date.parse(task.updatedAt))).toBe(false)
      expect(Date.parse(task.updatedAt)).toBeGreaterThanOrEqual(Date.parse(task.createdAt))
      if (task.dueDate !== null) expect(/^\d{4}-\d{2}-\d{2}$/.test(task.dueDate)).toBe(true)
      if (task.estimatedMinutes !== null) {
        expect(Number.isInteger(task.estimatedMinutes)).toBe(true)
        expect(task.estimatedMinutes).toBeGreaterThan(0)
      }
      if (task.status === 'done') expect(task.completedAt).not.toBeNull()
      if (task.tags.length > 0) {
        expect(new Set(task.tags).size).toBe(task.tags.length)
      }
    }
  })

  it('同一种子生成结果可复现', () => {
    const a = generateSeedTasks(100, 123)
    const b = generateSeedTasks(100, 123)
    expect(a.map((t: Task) => t.id + t.title)).toEqual(b.map((t) => t.id + t.title))
  })

  it('不同种子生成结果不同', () => {
    const a = generateSeedTasks(100, 1)
    const b = generateSeedTasks(100, 2)
    expect(a.map((t) => t.title)).not.toEqual(b.map((t) => t.title))
  })
})
