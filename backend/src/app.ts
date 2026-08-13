// 应用工厂：便于测试与启动脚本复用

import fs from 'node:fs'
import path from 'node:path'
import cors from 'cors'
import express, { type Express } from 'express'
import { JsonStore } from './db/json-store'
import { TaskRepository, type RepositoryInitResult } from './db/repository'
import { apiNotFoundHandler, errorHandler } from './middleware/error-handler'
import { devFailureSimulator } from './middleware/dev-failure'
import { createEventsRouter } from './routes/events'
import { createImportExportRouter } from './routes/import-export'
import { createMetaRouter } from './routes/meta'
import { createTasksRouter } from './routes/tasks'
import { EventBus } from './services/event-bus'

export interface CreateAppOptions {
  dataFile: string
  seedSize?: number
  seed?: number
  failRate?: number
  /** 是否托管构建后的前端静态资源（生产模式） */
  serveFrontend?: boolean
}

export interface DevTaskApp {
  app: Express
  repo: TaskRepository
  bus: EventBus
  init: RepositoryInitResult
}

export async function createApp(options: CreateAppOptions): Promise<DevTaskApp> {
  const store = new JsonStore(options.dataFile)
  const repo = new TaskRepository(store, options.seedSize ?? 0, options.seed ?? 1)
  const init = await repo.init()
  const bus = new EventBus()

  const app = express()
  app.disable('x-powered-by')
  app.use(cors())
  app.use('/api', devFailureSimulator(options.failRate ?? 0))
  app.use(express.json({ limit: '25mb' }))

  const api = express.Router()
  api.use('/tasks', createTasksRouter(repo, bus))
  api.use(createMetaRouter(repo))
  api.use(createImportExportRouter(repo, bus))
  api.use(createEventsRouter(bus))
  app.use('/api', api)

  // /api 下的 404 与错误统一走 JSON 格式
  app.use('/api', apiNotFoundHandler)
  app.use(errorHandler)

  if (options.serveFrontend !== false) {
    const frontendDist = path.resolve(__dirname, '..', '..', 'frontend', 'dist')
    if (fs.existsSync(frontendDist)) {
      app.use(express.static(frontendDist))
      app.get('*', (req, res, next) => {
        if (req.path.startsWith('/api/')) {
          next()
          return
        }
        res.sendFile(path.join(frontendDist, 'index.html'))
      })
    }
  }

  return { app, repo, bus, init }
}
