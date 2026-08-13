// 任务 CRUD 与批量操作路由

import { Router } from 'express'
import {
  validateCreateTaskInput,
  validatePriority,
  validateStatus,
  validateUpdateTaskInput,
  type BatchUpdateInput,
} from '@devtask/shared'
import type { TaskRepository } from '../db/repository'
import { AppError, validationError } from '../errors'
import { parseTaskQuery } from '../query'
import type { EventBus } from '../services/event-bus'
import { asyncHandler } from '../utils/async-handler'

function validateBatchIds(body: unknown): string[] {
  if (typeof body !== 'object' || body === null) {
    throw new AppError(400, 'VALIDATION_ERROR', '请求体必须是对象')
  }
  const raw = (body as Record<string, unknown>).ids
  if (!Array.isArray(raw)) {
    throw new AppError(400, 'VALIDATION_ERROR', 'ids 必须是非空字符串数组')
  }
  const ids = new Set<string>()
  for (const item of raw) {
    if (typeof item !== 'string' || item.trim() === '') {
      throw new AppError(400, 'VALIDATION_ERROR', 'ids 必须是非空字符串数组')
    }
    ids.add(item)
  }
  if (ids.size === 0) {
    throw new AppError(400, 'VALIDATION_ERROR', 'ids 不能为空')
  }
  return [...ids]
}

export function createTasksRouter(repo: TaskRepository, bus: EventBus): Router {
  const router = Router()

  // GET /api/tasks —— 搜索 / 筛选 / 排序 / 分页
  router.get('/', (req, res) => {
    const query = parseTaskQuery(req.query as Record<string, unknown>)
    res.json({ success: true, data: repo.list(query) })
  })

  // POST /api/tasks
  router.post(
    '/',
    asyncHandler(async (req, res) => {
      const validation = validateCreateTaskInput(req.body)
      if (!validation.ok) throw validationError(validation.issues)
      const task = await repo.create(validation.value)
      bus.publish({ type: 'task.created', task })
      res.status(201).json({ success: true, data: task })
    }),
  )

  // POST /api/tasks/batch-delete
  router.post(
    '/batch-delete',
    asyncHandler(async (req, res) => {
      const ids = validateBatchIds(req.body)
      const removed = await repo.batchDelete(ids)
      for (const task of removed) bus.publish({ type: 'task.deleted', task })
      res.json({ success: true, data: { deleted: removed.length } })
    }),
  )

  // POST /api/tasks/batch-update
  router.post(
    '/batch-update',
    asyncHandler(async (req, res) => {
      if (typeof req.body !== 'object' || req.body === null) {
        throw new AppError(400, 'VALIDATION_ERROR', '请求体必须是对象')
      }
      const body = req.body as Record<string, unknown>
      const ids = validateBatchIds(body)
      const hasStatus = Object.prototype.hasOwnProperty.call(body, 'status')
      const hasPriority = Object.prototype.hasOwnProperty.call(body, 'priority')
      if (!hasStatus && !hasPriority) {
        throw new AppError(400, 'VALIDATION_ERROR', '至少需要提供 status 或 priority')
      }
      const patch: Pick<BatchUpdateInput, 'status' | 'priority'> = {}
      if (hasStatus) {
        const r = validateStatus(body.status)
        if (!r.ok) throw validationError(r.issues)
        patch.status = r.value
      }
      if (hasPriority) {
        const r = validatePriority(body.priority)
        if (!r.ok) throw validationError(r.issues)
        patch.priority = r.value
      }
      const updated = await repo.batchUpdate(ids, patch)
      for (const task of updated) bus.publish({ type: 'task.updated', task })
      res.json({ success: true, data: { updated: updated.length } })
    }),
  )

  // GET /api/tasks/:id
  router.get('/:id', (req, res) => {
    const task = repo.getById(req.params.id)
    if (task === null) throw new AppError(404, 'TASK_NOT_FOUND', '任务不存在')
    res.json({ success: true, data: task })
  })

  // PUT /api/tasks/:id —— 携带旧 version，冲突返回 409
  router.put(
    '/:id',
    asyncHandler(async (req, res) => {
      const validation = validateUpdateTaskInput(req.body)
      if (!validation.ok) throw validationError(validation.issues)
      const task = await repo.update(req.params.id, validation.value)
      bus.publish({ type: 'task.updated', task })
      res.json({ success: true, data: task })
    }),
  )

  // DELETE /api/tasks/:id
  router.delete(
    '/:id',
    asyncHandler(async (req, res) => {
      const task = await repo.delete(req.params.id)
      bus.publish({ type: 'task.deleted', task })
      res.json({ success: true, data: { id: task.id } })
    }),
  )

  return router
}
