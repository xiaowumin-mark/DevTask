// 任务仓库：内存态数据 + 串行持久化。
// 所有修改方法先同步修改内存（同一进程内天然原子），再进入写入队列落盘。

import { randomUUID } from 'node:crypto'
import {
  isOverdue,
  isToday,
  nowIso,
  PAGE_SIZE_DEFAULT,
  sortTasks,
  matchesTaskFilters,
  type BatchUpdateInput,
  type CreateTaskInput,
  type ExportFile,
  type Paginated,
  type Task,
  type TaskFilters,
  type TaskQuery,
  type TaskStats,
  type TaskStatus,
  type UpdateTaskInput,
} from '@devtask/shared'
import type { StoreFile, JsonStore } from './json-store'
import { generateSeedTasks } from './seed'
import { AppError } from '../errors'

export interface RepositoryInitResult {
  seeded: boolean
  count: number
}

export class TaskRepository {
  private data: StoreFile = { schemaVersion: 1, tasks: [] }

  constructor(
    private readonly store: JsonStore,
    private readonly seedSize: number,
    private readonly seed: number,
  ) {}

  async init(): Promise<RepositoryInitResult> {
    const loaded = await this.store.load()
    if (loaded === null && this.seedSize > 0) {
      const tasks = generateSeedTasks(this.seedSize, this.seed)
      this.data = { schemaVersion: 1, tasks }
      await this.store.save(this.data)
      return { seeded: true, count: tasks.length }
    }
    if (loaded !== null) {
      this.data = loaded
      return { seeded: false, count: loaded.tasks.length }
    }
    return { seeded: false, count: 0 }
  }

  private get tasks(): Task[] {
    return this.data.tasks
  }

  private async persist(): Promise<void> {
    await this.store.save(this.data)
  }

  count(): number {
    return this.tasks.length
  }

  list(query: TaskQuery, now: Date = new Date()): Paginated<Task> {
    const page = query.page ?? 1
    const pageSize = query.pageSize ?? PAGE_SIZE_DEFAULT
    const filters: TaskFilters = {
      search: query.search,
      status: query.status,
      priority: query.priority,
      tag: query.tag,
      assignee: query.assignee,
      overdue: query.overdue,
    }
    const filtered = this.tasks.filter((task) => matchesTaskFilters(task, filters, now))
    const sorted = sortTasks(filtered, query.sort ?? 'updatedAt', query.order ?? 'desc')
    const total = sorted.length
    const totalPages = Math.max(1, Math.ceil(total / pageSize))
    const start = (page - 1) * pageSize
    return {
      items: sorted.slice(start, start + pageSize),
      total,
      page,
      pageSize,
      totalPages,
    }
  }

  getById(id: string): Task | null {
    return this.tasks.find((task) => task.id === id) ?? null
  }

  async create(input: CreateTaskInput): Promise<Task> {
    const now = nowIso()
    const task: Task = {
      id: randomUUID(),
      version: 1,
      title: input.title,
      description: input.description ?? '',
      status: input.status ?? 'todo',
      priority: input.priority ?? 'medium',
      tags: [...(input.tags ?? [])],
      assignee: input.assignee ?? null,
      createdAt: now,
      updatedAt: now,
      dueDate: input.dueDate ?? null,
      estimatedMinutes: input.estimatedMinutes ?? null,
      completedAt: input.status === 'done' ? now : null,
    }
    this.tasks.push(task)
    await this.persist()
    return task
  }

  async update(id: string, input: UpdateTaskInput): Promise<Task> {
    const index = this.tasks.findIndex((task) => task.id === id)
    if (index === -1) throw new AppError(404, 'TASK_NOT_FOUND', '任务不存在')
    const current = this.tasks[index]
    if (current === undefined) throw new AppError(404, 'TASK_NOT_FOUND', '任务不存在')
    if (current.version !== input.version) {
      throw new AppError(409, 'VERSION_CONFLICT', '该任务已经被其他操作修改，请重新加载后再保存')
    }

    const updatedAt = nowIso()
    const next: Task = {
      ...current,
      version: current.version + 1,
      updatedAt,
    }
    if (input.title !== undefined) next.title = input.title
    if (input.description !== undefined) next.description = input.description
    if (input.priority !== undefined) next.priority = input.priority
    if (input.tags !== undefined) next.tags = [...input.tags]
    if (input.assignee !== undefined) next.assignee = input.assignee
    if (input.dueDate !== undefined) next.dueDate = input.dueDate
    if (input.estimatedMinutes !== undefined) next.estimatedMinutes = input.estimatedMinutes
    if (input.status !== undefined && input.status !== current.status) {
      next.status = input.status
      next.completedAt = input.status === 'done' ? updatedAt : null
    }

    this.tasks[index] = next
    await this.persist()
    return next
  }

  async delete(id: string): Promise<Task> {
    const index = this.tasks.findIndex((task) => task.id === id)
    if (index === -1) throw new AppError(404, 'TASK_NOT_FOUND', '任务不存在')
    const [removed] = this.tasks.splice(index, 1)
    await this.persist()
    if (removed === undefined) throw new AppError(404, 'TASK_NOT_FOUND', '任务不存在')
    return removed
  }

  async batchDelete(ids: string[]): Promise<Task[]> {
    const idSet = new Set(ids)
    const removed: Task[] = []
    this.data = {
      ...this.data,
      tasks: this.tasks.filter((task) => {
        if (idSet.has(task.id)) {
          removed.push(task)
          return false
        }
        return true
      }),
    }
    await this.persist()
    return removed
  }

  async batchUpdate(ids: string[], patch: Pick<BatchUpdateInput, 'status' | 'priority'>): Promise<Task[]> {
    const idSet = new Set(ids)
    const now = nowIso()
    const updated: Task[] = []
    for (const task of this.tasks) {
      if (!idSet.has(task.id)) continue
      let changed = false
      if (patch.status !== undefined && patch.status !== task.status) {
        task.status = patch.status
        task.completedAt = patch.status === 'done' ? now : null
        changed = true
      }
      if (patch.priority !== undefined && patch.priority !== task.priority) {
        task.priority = patch.priority
        changed = true
      }
      if (changed) {
        task.version += 1
        task.updatedAt = now
        updated.push(task)
      }
    }
    await this.persist()
    return updated
  }

  stats(now: Date = new Date()): TaskStats {
    const byStatus: Record<TaskStatus, number> = { todo: 0, 'in-progress': 0, done: 0 }
    let highPriority = 0
    let overdue = 0
    let completedToday = 0
    for (const task of this.tasks) {
      byStatus[task.status] += 1
      if (task.priority === 'high' || task.priority === 'critical') highPriority += 1
      if (isOverdue(task, now)) overdue += 1
      if (task.completedAt !== null && isToday(task.completedAt, now)) completedToday += 1
    }
    return {
      total: this.tasks.length,
      byStatus,
      highPriority,
      overdue,
      completedToday,
      recentTasks: sortTasks(this.tasks, 'updatedAt', 'desc').slice(0, 10),
    }
  }

  tags(): string[] {
    const set = new Set<string>()
    for (const task of this.tasks) {
      for (const tag of task.tags) set.add(tag)
    }
    return [...set].sort((a, b) => a.localeCompare(b))
  }

  assignees(): string[] {
    const set = new Set<string>()
    for (const task of this.tasks) {
      if (task.assignee !== null) set.add(task.assignee)
    }
    return [...set].sort((a, b) => a.localeCompare(b))
  }

  exportAll(): ExportFile {
    return {
      format: 'devtask-export',
      version: 1,
      exportedAt: nowIso(),
      count: this.tasks.length,
      tasks: this.tasks.map((task) => ({ ...task, tags: [...task.tags] })),
    }
  }

  async importReplace(tasks: Task[]): Promise<void> {
    this.data = { schemaVersion: 1, tasks }
    await this.persist()
  }
}
