import type { Task, TaskPriority, TaskStatus } from '../src/types'

let counter = 0

export function makeTask(overrides: Partial<Task> = {}): Task {
  counter += 1
  return {
    id: overrides.id ?? `task-${counter}`,
    version: overrides.version ?? 1,
    title: overrides.title ?? `任务 ${counter}`,
    description: overrides.description ?? '',
    status: overrides.status ?? 'todo',
    priority: overrides.priority ?? 'medium',
    tags: overrides.tags ?? [],
    assignee: overrides.assignee ?? null,
    createdAt: overrides.createdAt ?? '2024-06-01T08:00:00.000Z',
    updatedAt: overrides.updatedAt ?? '2024-06-01T08:00:00.000Z',
    dueDate: overrides.dueDate ?? null,
    estimatedMinutes: overrides.estimatedMinutes ?? null,
    completedAt: overrides.completedAt ?? null,
  }
}

export function statusOf(value: unknown): TaskStatus {
  return value as TaskStatus
}

export function priorityOf(value: unknown): TaskPriority {
  return value as TaskPriority
}
