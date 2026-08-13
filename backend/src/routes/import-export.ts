// 导入导出路由。
// 导出：直接返回 JSON 文件内容（带下载头），便于保存与再导入。
// 导入：parse(express.json) -> validate -> normalize -> replace，全部成功后才替换数据。

import { Router } from 'express'
import { validateExportFile } from '@devtask/shared'
import type { TaskRepository } from '../db/repository'
import { AppError } from '../errors'
import type { EventBus } from '../services/event-bus'
import { asyncHandler } from '../utils/async-handler'

export function createImportExportRouter(repo: TaskRepository, bus: EventBus): Router {
  const router = Router()

  router.get('/export', (_req, res) => {
    const file = repo.exportAll()
    const date = new Date().toISOString().slice(0, 10)
    res.setHeader('Content-Type', 'application/json; charset=utf-8')
    res.setHeader('Content-Disposition', `attachment; filename="devtask-export-${date}.json"`)
    res.send(JSON.stringify(file, null, 2))
  })

  router.post(
    '/import',
    asyncHandler(async (req, res) => {
      const validation = validateExportFile(req.body)
      if (!validation.ok) {
        const first = validation.issues[0] ?? '导入数据校验失败'
        throw new AppError(400, 'INVALID_IMPORT', first, { issues: validation.issues })
      }
      await repo.importReplace(validation.value.tasks)
      bus.publish({ type: 'tasks.imported', count: validation.value.count })
      res.json({ success: true, data: { imported: validation.value.count } })
    }),
  )

  return router
}
