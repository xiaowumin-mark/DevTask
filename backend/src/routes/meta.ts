// 统计 / tags / assignees 元数据路由

import { Router } from 'express'
import type { TaskRepository } from '../db/repository'

export function createMetaRouter(repo: TaskRepository): Router {
  const router = Router()

  router.get('/stats', (_req, res) => {
    res.json({ success: true, data: repo.stats() })
  })

  router.get('/tags', (_req, res) => {
    res.json({ success: true, data: { tags: repo.tags() } })
  })

  router.get('/assignees', (_req, res) => {
    res.json({ success: true, data: { assignees: repo.assignees() } })
  })

  router.get('/health', (_req, res) => {
    res.json({ success: true, data: { status: 'ok', tasks: repo.count() } })
  })

  return router
}
