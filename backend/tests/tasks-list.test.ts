import { describe, expect, it } from 'vitest'
import request from 'supertest'
import type { Paginated, Task } from '@devtask/shared'
import { createTaskViaApi, createTestApp } from './helpers'

describe('GET /api/tasks（分页）', () => {
  it('默认 page=1 pageSize=20，返回 total / totalPages', async () => {
    const { app } = await createTestApp({ seedSize: 0 })
    for (let i = 0; i < 25; i += 1) await createTaskViaApi(app, { title: `任务 ${i}` })
    const res = await request(app).get('/api/tasks').expect(200)
    const data = res.body.data as Paginated<Task>
    expect(data.items).toHaveLength(20)
    expect(data.total).toBe(25)
    expect(data.totalPages).toBe(2)
    expect(data.page).toBe(1)
  })

  it('page=2&pageSize=10 返回第 2 页数据', async () => {
    const { app } = await createTestApp({ seedSize: 0 })
    for (let i = 0; i < 25; i += 1) await createTaskViaApi(app, { title: `任务 ${i}` })
    const res = await request(app).get('/api/tasks?page=2&pageSize=10').expect(200)
    const data = res.body.data as Paginated<Task>
    expect(data.items).toHaveLength(10)
    expect(data.page).toBe(2)
    expect(data.total).toBe(25)
  })

  it('超出范围的 page 返回空数组且 total 不变', async () => {
    const { app } = await createTestApp({ seedSize: 0 })
    await createTaskViaApi(app)
    const res = await request(app).get('/api/tasks?page=99').expect(200)
    expect((res.body.data as Paginated<Task>).items).toHaveLength(0)
  })

  it('非法分页参数 -> 400', async () => {
    const { app } = await createTestApp()
    await request(app).get('/api/tasks?page=0').expect(400)
    await request(app).get('/api/tasks?page=abc').expect(400)
    await request(app).get('/api/tasks?pageSize=101').expect(400)
    await request(app).get('/api/tasks?pageSize=-1').expect(400)
  })
})

describe('GET /api/tasks（搜索）', () => {
  it('按标题 / 描述 / tag / assignee 搜索', async () => {
    const { app } = await createTestApp({ seedSize: 0 })
    await createTaskViaApi(app, { title: '修复登录 Token 问题' })
    await createTaskViaApi(app, { description: '这里提到 UniqueWord 关键字' })
    await createTaskViaApi(app, { tags: ['performance-tuning'] })
    await createTaskViaApi(app, { assignee: '张伟' })
    await createTaskViaApi(app, { title: '无关任务' })

    const byTitle = await request(app).get('/api/tasks?search=token').expect(200)
    expect((byTitle.body.data as Paginated<Task>).total).toBe(1)
    const byDescription = await request(app).get('/api/tasks?search=uniqueword').expect(200)
    expect((byDescription.body.data as Paginated<Task>).total).toBe(1)
    const byTag = await request(app).get('/api/tasks?search=PERFORMANCE').expect(200)
    expect((byTag.body.data as Paginated<Task>).total).toBe(1)
    const byAssignee = await request(app).get('/api/tasks?search=张').expect(200)
    expect((byAssignee.body.data as Paginated<Task>).total).toBe(1)
  })
})

describe('GET /api/tasks（筛选）', () => {
  it('status / priority / tag / assignee 组合筛选', async () => {
    const { app } = await createTestApp({ seedSize: 0 })
    await createTaskViaApi(app, { title: '命中1', status: 'in-progress', priority: 'high', tags: ['api'] })
    await createTaskViaApi(app, { title: '命中2', status: 'in-progress', priority: 'high', tags: ['api', 'ui'] })
    await createTaskViaApi(app, { title: '不命中-状态', status: 'todo', priority: 'high', tags: ['api'] })
    await createTaskViaApi(app, { title: '不命中-优先级', status: 'in-progress', priority: 'low', tags: ['api'] })
    await createTaskViaApi(app, { title: '不命中-tag', status: 'in-progress', priority: 'high', tags: ['ui'] })

    const res = await request(app)
      .get('/api/tasks?status=in-progress&priority=high&tag=api')
      .expect(200)
    const data = res.body.data as Paginated<Task>
    expect(data.total).toBe(2)
    expect(data.items.map((t) => t.title).sort()).toEqual(['命中1', '命中2'])
  })

  it('按未分配（assignee= 空串）筛选', async () => {
    const { app } = await createTestApp({ seedSize: 0 })
    await createTaskViaApi(app, { title: '有负责人', assignee: '张伟' })
    await createTaskViaApi(app, { title: '无负责人' })
    const res = await request(app).get('/api/tasks?assignee=').expect(200)
    const data = res.body.data as Paginated<Task>
    expect(data.total).toBe(1)
    expect(data.items[0]?.title).toBe('无负责人')
  })

  it('按逾期筛选', async () => {
    const { app } = await createTestApp({ seedSize: 0 })
    const yesterday = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10)
    const tomorrow = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10)
    await createTaskViaApi(app, { title: '已逾期', dueDate: yesterday })
    await createTaskViaApi(app, { title: '未逾期', dueDate: tomorrow })
    await createTaskViaApi(app, { title: '已完成不逾期', status: 'done', dueDate: yesterday, completedAt: new Date().toISOString() })

    const overdue = await request(app).get('/api/tasks?overdue=true').expect(200)
    expect((overdue.body.data as Paginated<Task>).total).toBe(1)
    expect((overdue.body.data as Paginated<Task>).items[0]?.title).toBe('已逾期')
  })

  it('非法筛选参数 -> 400', async () => {
    const { app } = await createTestApp()
    await request(app).get('/api/tasks?status=nope').expect(400)
    await request(app).get('/api/tasks?priority=nope').expect(400)
    await request(app).get('/api/tasks?overdue=yes').expect(400)
    await request(app).get('/api/tasks?sort=nope').expect(400)
    await request(app).get('/api/tasks?order=up').expect(400)
  })
})

describe('GET /api/tasks（排序）', () => {
  it('按优先级升序 / 降序', async () => {
    const { app } = await createTestApp({ seedSize: 0 })
    await createTaskViaApi(app, { title: '低', priority: 'low' })
    await createTaskViaApi(app, { title: '高', priority: 'high' })
    await createTaskViaApi(app, { title: '紧急', priority: 'critical' })
    await createTaskViaApi(app, { title: '中', priority: 'medium' })

    const asc = await request(app).get('/api/tasks?sort=priority&order=asc').expect(200)
    expect((asc.body.data as Paginated<Task>).items.map((t) => t.priority)).toEqual([
      'low', 'medium', 'high', 'critical',
    ])
    const desc = await request(app).get('/api/tasks?sort=priority&order=desc').expect(200)
    expect((desc.body.data as Paginated<Task>).items.map((t) => t.priority)).toEqual([
      'critical', 'high', 'medium', 'low',
    ])
  })

  it('按截止时间排序时 null 排最后', async () => {
    const { app } = await createTestApp({ seedSize: 0 })
    await createTaskViaApi(app, { title: '无截止', dueDate: null })
    await createTaskViaApi(app, { title: '早', dueDate: '2024-01-01' })
    await createTaskViaApi(app, { title: '晚', dueDate: '2025-01-01' })
    const res = await request(app).get('/api/tasks?sort=dueDate&order=desc').expect(200)
    const data = res.body.data as Paginated<Task>
    expect(data.items[0]?.title).toBe('晚')
    expect(data.items[data.items.length - 1]?.title).toBe('无截止')
  })

  it('按创建时间 / 预计耗时排序', async () => {
    const { app } = await createTestApp({ seedSize: 0 })
    await createTaskViaApi(app, { title: 'a', estimatedMinutes: 60 })
    await createTaskViaApi(app, { title: 'b', estimatedMinutes: 15 })
    const res = await request(app).get('/api/tasks?sort=estimatedMinutes&order=asc').expect(200)
    expect((res.body.data as Paginated<Task>).items[0]?.title).toBe('b')
    await request(app).get('/api/tasks?sort=createdAt&order=desc').expect(200)
  })
})

describe('POST /api/tasks/batch-delete / batch-update（批量操作）', () => {
  it('批量删除指定 id，返回删除数量', async () => {
    const { app } = await createTestApp({ seedSize: 0 })
    const a = await createTaskViaApi(app, { title: 'a' })
    const b = await createTaskViaApi(app, { title: 'b' })
    await createTaskViaApi(app, { title: 'c' })

    const res = await request(app)
      .post('/api/tasks/batch-delete')
      .send({ ids: [a.id, b.id, 'not-exist'] })
      .expect(200)
    expect(res.body.data.deleted).toBe(2)
    const list = await request(app).get('/api/tasks').expect(200)
    expect((list.body.data as Paginated<Task>).total).toBe(1)
  })

  it('批量修改状态与优先级', async () => {
    const { app } = await createTestApp({ seedSize: 0 })
    const a = await createTaskViaApi(app, { title: 'a' })
    const b = await createTaskViaApi(app, { title: 'b' })
    await createTaskViaApi(app, { title: 'c' })

    const res = await request(app)
      .post('/api/tasks/batch-update')
      .send({ ids: [a.id, b.id], status: 'done', priority: 'high' })
      .expect(200)
    expect(res.body.data.updated).toBe(2)

    const list = await request(app).get('/api/tasks?status=done&priority=high').expect(200)
    expect((list.body.data as Paginated<Task>).total).toBe(2)
    const doneTasks = (list.body.data as Paginated<Task>).items
    for (const task of doneTasks) {
      expect(task.completedAt).not.toBeNull()
      expect(task.version).toBe(2)
    }
  })

  it('批量修改：空 ids / 缺字段 / 非法值 -> 400', async () => {
    const { app } = await createTestApp()
    await request(app).post('/api/tasks/batch-delete').send({ ids: [] }).expect(400)
    await request(app).post('/api/tasks/batch-delete').send({}).expect(400)
    await request(app).post('/api/tasks/batch-update').send({ ids: ['x'] }).expect(400)
    await request(app)
      .post('/api/tasks/batch-update')
      .send({ ids: ['x'], status: 'archived' })
      .expect(400)
  })
})

describe('未知路由', () => {
  it('/api 下未注册路由 -> 404 NOT_FOUND 错误码', async () => {
    const { app } = await createTestApp()
    const res = await request(app).get('/api/whatever').expect(404)
    expect(res.body.error.code).toBe('NOT_FOUND')
  })
})
