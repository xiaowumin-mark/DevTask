import { describe, expect, it } from 'vitest'
import request from 'supertest'
import type { ExportFile, Paginated, Task } from '@devtask/shared'
import { createTaskViaApi, createTestApp } from './helpers'

function buildExport(tasks: Array<Partial<Task> & { id: string; title: string }>): ExportFile {
  return {
    format: 'devtask-export',
    version: 1,
    exportedAt: new Date().toISOString(),
    count: tasks.length,
    tasks: tasks.map((t) => ({
      id: t.id,
      version: t.version ?? 1,
      title: t.title,
      description: t.description ?? '',
      status: t.status ?? 'todo',
      priority: t.priority ?? 'medium',
      tags: t.tags ?? [],
      assignee: t.assignee ?? null,
      createdAt: t.createdAt ?? '2024-06-01T08:00:00.000Z',
      updatedAt: t.updatedAt ?? '2024-06-01T08:00:00.000Z',
      dueDate: t.dueDate ?? null,
      estimatedMinutes: t.estimatedMinutes ?? null,
      completedAt: t.completedAt ?? null,
    })),
  }
}

describe('GET /api/export', () => {
  it('导出全部任务，包含下载头与完整字段', async () => {
    const { app } = await createTestApp({ seedSize: 0 })
    await createTaskViaApi(app, { title: '导出我', tags: ['api'] })
    const res = await request(app).get('/api/export').expect(200)
    expect(res.headers['content-disposition']).toContain('attachment')
    const file = res.body as ExportFile
    expect(file.format).toBe('devtask-export')
    expect(file.tasks).toHaveLength(1)
    expect(file.tasks[0]?.title).toBe('导出我')
  })

  it('导出 -> 重新导入（round trip）保持数据一致', async () => {
    const { app } = await createTestApp({ seedSize: 0 })
    await createTaskViaApi(app, { title: '往返任务', priority: 'high', tags: ['round'] })
    const exported = await request(app).get('/api/export').expect(200)

    const imported = await request(app).post('/api/import').send(exported.body).expect(200)
    expect(imported.body.data.imported).toBe(1)
    const list = await request(app).get('/api/tasks').expect(200)
    const data = list.body.data as Paginated<Task>
    expect(data.total).toBe(1)
    expect(data.items[0]?.title).toBe('往返任务')
  })
})

describe('POST /api/import', () => {
  it('导入合法文件整体替换现有数据', async () => {
    const { app } = await createTestApp({ seedSize: 0 })
    await createTaskViaApi(app, { title: '旧数据' })
    const file = buildExport([
      { id: 'a', title: '新任务A', status: 'in-progress', priority: 'high' },
      { id: 'b', title: '新任务B', status: 'done' },
    ])
    const res = await request(app).post('/api/import').send(file).expect(200)
    expect(res.body.data.imported).toBe(2)

    const list = await request(app).get('/api/tasks').expect(200)
    const data = list.body.data as Paginated<Task>
    expect(data.total).toBe(2)
    expect(data.items.some((t) => t.title === '旧数据')).toBe(false)
  })

  it('导入数据缺省字段被归一化（默认状态/优先级/时间）', async () => {
    const { app } = await createTestApp({ seedSize: 0 })
    const file = buildExport([{ id: 'a', title: ' 极简任务 ' }])
    await request(app).post('/api/import').send(file).expect(200)
    const list = await request(app).get('/api/tasks').expect(200)
    const task = (list.body.data as Paginated<Task>).items[0] as Task
    expect(task.title).toBe('极简任务')
    expect(task.status).toBe('todo')
    expect(task.priority).toBe('medium')
    expect(Number.isNaN(Date.parse(task.createdAt))).toBe(false)
  })

  it('非法 status 报错并指出第几条数据', async () => {
    const { app } = await createTestApp({ seedSize: 0 })
    await createTaskViaApi(app, { title: '受保护数据' })
    const file = buildExport([
      { id: 'ok', title: 'ok' },
      { id: 'bad', title: 'bad', status: 'archived' as never },
    ])
    const res = await request(app).post('/api/import').send(file).expect(400)
    expect(res.body.error.code).toBe('INVALID_IMPORT')
    expect(res.body.error.message).toContain('第 2 条')

    // 导入失败不能破坏原有数据
    const list = await request(app).get('/api/tasks').expect(200)
    expect((list.body.data as Paginated<Task>).total).toBe(1)
  })

  it('重复 id 报错', async () => {
    const { app } = await createTestApp({ seedSize: 0 })
    const file = buildExport([
      { id: 'dup', title: 'a' },
      { id: 'dup', title: 'b' },
    ])
    const res = await request(app).post('/api/import').send(file).expect(400)
    expect(res.body.error.code).toBe('INVALID_IMPORT')
    expect(res.body.error.message).toContain('重复')
  })

  it('缺 id / 非法时间字段报错', async () => {
    const { app } = await createTestApp({ seedSize: 0 })
    const noId = buildExport([{ id: '', title: 'x' }])
    const res = await request(app).post('/api/import').send(noId).expect(400)
    expect(res.body.error.message).toContain('id')

    const badTime = buildExport([{ id: 'a', title: 'x', createdAt: '昨天' }])
    await request(app).post('/api/import').send(badTime).expect(400)
  })

  it('请求体不是合法 JSON -> 400 INVALID_JSON', async () => {
    const { app } = await createTestApp({ seedSize: 0 })
    const res = await request(app)
      .post('/api/import')
      .set('Content-Type', 'application/json')
      .send('{not valid json')
      .expect(400)
    expect(res.body.error.code).toBe('INVALID_JSON')
  })

  it('请求体不是对象 -> 400 INVALID_IMPORT', async () => {
    const { app } = await createTestApp({ seedSize: 0 })
    await request(app).post('/api/import').send([1, 2, 3]).expect(400)
    await request(app).post('/api/import').send({ foo: 'bar' }).expect(400)
  })

  it('format 不匹配 -> 400', async () => {
    const { app } = await createTestApp({ seedSize: 0 })
    await request(app)
      .post('/api/import')
      .send({ format: 'other-format', tasks: [] })
      .expect(400)
  })
})

describe('模拟随机失败（DEV_FAIL_RATE）', () => {
  it('failRate=1 时写操作 500 SIMULATED_FAILURE，读操作不受影响', async () => {
    const { app } = await createTestApp({ seedSize: 5, failRate: 1 })
    const list = await request(app).get('/api/tasks').expect(200)
    const taskId = (list.body.data as Paginated<Task>).items[0]?.id as string

    const put = await request(app)
      .put(`/api/tasks/${taskId}`)
      .send({ version: 1, status: 'done' })
      .expect(500)
    expect(put.body.error.code).toBe('SIMULATED_FAILURE')

    const post = await request(app).post('/api/tasks').send({ title: 'x' }).expect(500)
    expect(post.body.error.code).toBe('SIMULATED_FAILURE')

    // 数据未被修改
    const after = await request(app).get(`/api/tasks/${taskId}`).expect(200)
    expect((after.body.data as Task).version).toBe(1)
  })
})
