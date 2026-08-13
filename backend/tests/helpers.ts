import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import request from 'supertest'
import type { Express } from 'express'
import { createApp } from '../src/app'
import type { EventBus } from '../src/services/event-bus'
import type { TaskRepository } from '../src/db/repository'

export interface TestApp {
  app: Express
  repo: TaskRepository
  bus: EventBus
  dataFile: string
}

/** 每个测试独立的数据文件（临时目录），互不影响 */
export async function createTestApp(
  options: { seedSize?: number; failRate?: number } = {},
): Promise<TestApp> {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'devtask-test-'))
  const dataFile = path.join(dir, 'tasks.json')
  const created = await createApp({
    dataFile,
    seedSize: options.seedSize ?? 30,
    seed: 42,
    failRate: options.failRate ?? 0,
    serveFrontend: false,
  })
  return { ...created, dataFile }
}

export async function createTaskViaApi(
  app: Express,
  overrides: Record<string, unknown> = {},
): Promise<Record<string, unknown>> {
  const body = { title: `测试任务 ${Date.now()}-${Math.random()}`, ...overrides }
  const response = await request(app).post('/api/tasks').send(body).expect(201)
  return response.body.data as Record<string, unknown>
}
