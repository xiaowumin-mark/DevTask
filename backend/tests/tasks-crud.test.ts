import { describe, expect, it } from 'vitest'
import request from 'supertest'
import type { Task } from '@devtask/shared'
import { createTaskViaApi, createTestApp } from './helpers'

describe('POST /api/tasks（创建）', () => {
  it('创建任务：id 由后端生成，version=1，时间为 ISO 字符串', async () => {
    const { app } = await createTestApp()
    const res = await request(app)
      .post('/api/tasks')
      .send({ title: '  修复登录问题  ' })
      .expect(201)
    expect(res.body.success).toBe(true)
    const task = res.body.data as Task
    expect(typeof task.id).toBe('string')
    expect(task.id.length).toBeGreaterThan(0)
    expect(task.version).toBe(1)
    expect(task.title).toBe('修复登录问题')
    expect(task.status).toBe('todo')
    expect(task.priority).toBe('medium')
    expect(Number.isNaN(Date.parse(task.createdAt))).toBe(false)
    expect(Number.isNaN(Date.parse(task.updatedAt))).toBe(false)
  })

  it('创建完整字段任务', async () => {
    const { app } = await createTestApp()
    const res = await request(app)
      .post('/api/tasks')
      .send({
        title: '完整任务',
        description: '描述',
        status: 'in-progress',
        priority: 'high',
        tags: ['api', 'bug'],
        assignee: '张伟',
        dueDate: '2024-12-31',
        estimatedMinutes: 90,
      })
      .expect(201)
    const task = res.body.data as Task
    expect(task.tags).toEqual(['api', 'bug'])
    expect(task.assignee).toBe('张伟')
    expect(task.dueDate).toBe('2024-12-31')
    expect(task.estimatedMinutes).toBe(90)
    expect(task.completedAt).toBeNull()
  })

  it('创建为 done 状态时自动写入 completedAt', async () => {
    const { app } = await createTestApp()
    const res = await request(app).post('/api/tasks').send({ title: 'x', status: 'done' }).expect(201)
    expect((res.body.data as Task).completedAt).not.toBeNull()
  })

  it('空标题 -> 400 VALIDATION_ERROR', async () => {
    const { app } = await createTestApp()
    const res = await request(app).post('/api/tasks').send({ title: '   ' }).expect(400)
    expect(res.body.success).toBe(false)
    expect(res.body.error.code).toBe('VALIDATION_ERROR')
  })

  it('标题超过 200 字符 -> 400', async () => {
    const { app } = await createTestApp()
    const res = await request(app)
      .post('/api/tasks')
      .send({ title: 'x'.repeat(201) })
      .expect(400)
    expect(res.body.error.code).toBe('VALIDATION_ERROR')
  })

  it('非法 status / priority -> 400', async () => {
    const { app } = await createTestApp()
    await request(app).post('/api/tasks').send({ title: 'x', status: 'archived' }).expect(400)
    await request(app).post('/api/tasks').send({ title: 'x', priority: 'urgent' }).expect(400)
  })

  it('重复 tags -> 400', async () => {
    const { app } = await createTestApp()
    const res = await request(app)
      .post('/api/tasks')
      .send({ title: 'x', tags: ['bug', 'bug'] })
      .expect(400)
    expect(res.body.error.details.issues[0].path).toContain('tags')
  })

  it('非法 estimatedMinutes（0 / 负数 / 小数 / 字符串）-> 400', async () => {
    const { app } = await createTestApp()
    await request(app).post('/api/tasks').send({ title: 'x', estimatedMinutes: 0 }).expect(400)
    await request(app).post('/api/tasks').send({ title: 'x', estimatedMinutes: -10 }).expect(400)
    await request(app).post('/api/tasks').send({ title: 'x', estimatedMinutes: 1.5 }).expect(400)
    await request(app).post('/api/tasks').send({ title: 'x', estimatedMinutes: '30' }).expect(400)
  })

  it('非法 dueDate -> 400', async () => {
    const { app } = await createTestApp()
    await request(app).post('/api/tasks').send({ title: 'x', dueDate: '2024-02-30' }).expect(400)
    await request(app).post('/api/tasks').send({ title: 'x', dueDate: '2024/06/01' }).expect(400)
  })
})

describe('GET /api/tasks/:id（查询单个）', () => {
  it('返回已创建的任务', async () => {
    const { app } = await createTestApp()
    const created = await createTaskViaApi(app, { title: '查询我' })
    const res = await request(app).get(`/api/tasks/${created.id}`).expect(200)
    expect((res.body.data as Task).title).toBe('查询我')
  })

  it('不存在的任务 -> 404 TASK_NOT_FOUND', async () => {
    const { app } = await createTestApp()
    const res = await request(app).get('/api/tasks/not-exist').expect(404)
    expect(res.body.error.code).toBe('TASK_NOT_FOUND')
  })
})

describe('PUT /api/tasks/:id（修改 + 并发控制）', () => {
  it('修改字段：version +1，updatedAt 更新', async () => {
    const { app } = await createTestApp()
    const created = await createTaskViaApi(app, { title: '旧标题' })
    const res = await request(app)
      .put(`/api/tasks/${created.id}`)
      .send({ version: 1, title: '新标题', priority: 'critical' })
      .expect(200)
    const task = res.body.data as Task
    expect(task.title).toBe('新标题')
    expect(task.priority).toBe('critical')
    expect(task.version).toBe(2)
    expect(task.updatedAt).not.toBe(created.updatedAt)
  })

  it('version 不匹配 -> 409 VERSION_CONFLICT', async () => {
    const { app } = await createTestApp()
    const created = await createTaskViaApi(app)
    await request(app).put(`/api/tasks/${created.id}`).send({ version: 1, title: 'a' }).expect(200)
    const res = await request(app)
      .put(`/api/tasks/${created.id}`)
      .send({ version: 1, title: 'b' })
      .expect(409)
    expect(res.body.error.code).toBe('VERSION_CONFLICT')
  })

  it('缺 version -> 400', async () => {
    const { app } = await createTestApp()
    const created = await createTaskViaApi(app)
    await request(app).put(`/api/tasks/${created.id}`).send({ title: 'x' }).expect(400)
  })

  it('状态改为 done 写入 completedAt，改回 todo 清空', async () => {
    const { app } = await createTestApp()
    const created = await createTaskViaApi(app)
    const done = await request(app)
      .put(`/api/tasks/${created.id}`)
      .send({ version: 1, status: 'done' })
      .expect(200)
    expect((done.body.data as Task).completedAt).not.toBeNull()

    const todo = await request(app)
      .put(`/api/tasks/${created.id}`)
      .send({ version: 2, status: 'todo' })
      .expect(200)
    expect((todo.body.data as Task).completedAt).toBeNull()
  })

  it('修改不存在的任务 -> 404', async () => {
    const { app } = await createTestApp()
    const res = await request(app).put('/api/tasks/nope').send({ version: 1, title: 'x' }).expect(404)
    expect(res.body.error.code).toBe('TASK_NOT_FOUND')
  })
})

describe('DELETE /api/tasks/:id（删除）', () => {
  it('删除后无法再查询，重复删除 404', async () => {
    const { app } = await createTestApp()
    const created = await createTaskViaApi(app)
    const res = await request(app).delete(`/api/tasks/${created.id}`).expect(200)
    expect(res.body.data.id).toBe(created.id)
    await request(app).get(`/api/tasks/${created.id}`).expect(404)
    await request(app).delete(`/api/tasks/${created.id}`).expect(404)
  })
})
