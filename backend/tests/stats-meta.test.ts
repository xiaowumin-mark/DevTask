import { describe, expect, it } from 'vitest'
import request from 'supertest'
import type { TaskStats } from '@devtask/shared'
import { createTaskViaApi, createTestApp } from './helpers'

describe('GET /api/stats', () => {
  it('统计总数与各状态数量', async () => {
    const { app } = await createTestApp({ seedSize: 0 })
    await createTaskViaApi(app, { status: 'todo' })
    await createTaskViaApi(app, { status: 'in-progress' })
    await createTaskViaApi(app, { status: 'done' })

    const res = await request(app).get('/api/stats').expect(200)
    const stats = res.body.data as TaskStats
    expect(stats.total).toBe(3)
    expect(stats.byStatus.todo).toBe(1)
    expect(stats.byStatus['in-progress']).toBe(1)
    expect(stats.byStatus.done).toBe(1)
  })

  it('高优先级统计包含 high 与 critical', async () => {
    const { app } = await createTestApp({ seedSize: 0 })
    await createTaskViaApi(app, { priority: 'high' })
    await createTaskViaApi(app, { priority: 'critical' })
    await createTaskViaApi(app, { priority: 'low' })
    const res = await request(app).get('/api/stats').expect(200)
    expect((res.body.data as TaskStats).highPriority).toBe(2)
  })

  it('今日完成统计只计入当天完成的任务', async () => {
    const { app, repo } = await createTestApp({ seedSize: 0 })
    const todayDone = await createTaskViaApi(app, { status: 'done' })
    await createTaskViaApi(app, { status: 'done' })

    // 把第一条任务的完成时间改为昨天（白盒操作内存数据，验证统计口径）
    const yesterday = new Date(Date.now() - 86_400_000).toISOString()
    const task = repo.getById(String(todayDone.id))
    expect(task).not.toBeNull()
    if (task) task.completedAt = yesterday

    const res = await request(app).get('/api/stats').expect(200)
    expect((res.body.data as TaskStats).completedToday).toBe(1)
  })

  it('逾期统计', async () => {
    const { app } = await createTestApp({ seedSize: 0 })
    const yesterday = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10)
    await createTaskViaApi(app, { dueDate: yesterday })
    const res = await request(app).get('/api/stats').expect(200)
    expect((res.body.data as TaskStats).overdue).toBe(1)
  })

  it('最近修改任务不超过 10 条且按更新时间倒序', async () => {
    const { app } = await createTestApp({ seedSize: 0 })
    for (let i = 0; i < 15; i += 1) await createTaskViaApi(app, { title: `任务 ${i}` })
    const res = await request(app).get('/api/stats').expect(200)
    const recent = (res.body.data as TaskStats).recentTasks
    expect(recent).toHaveLength(10)
    const times = recent.map((t) => Date.parse(t.updatedAt))
    const sorted = [...times].sort((a, b) => b - a)
    expect(times).toEqual(sorted)
  })
})

describe('GET /api/tags / assignees', () => {
  it('返回去重排序后的 tags', async () => {
    const { app } = await createTestApp({ seedSize: 0 })
    await createTaskViaApi(app, { tags: ['zebra', 'apple'] })
    await createTaskViaApi(app, { tags: ['apple', 'mango'] })
    const res = await request(app).get('/api/tags').expect(200)
    expect(res.body.data.tags).toEqual(['apple', 'mango', 'zebra'])
  })

  it('返回去重排序后的 assignees（不含未分配）', async () => {
    const { app } = await createTestApp({ seedSize: 0 })
    await createTaskViaApi(app, { assignee: '李娜' })
    await createTaskViaApi(app, { assignee: '张伟' })
    await createTaskViaApi(app, { assignee: null })
    const res = await request(app).get('/api/assignees').expect(200)
    // localeCompare 按拼音排序：李(li) 在 张(zhang) 前
    expect(res.body.data.assignees).toEqual(['李娜', '张伟'])
  })
})

describe('GET /api/health', () => {
  it('返回服务健康状态', async () => {
    const { app } = await createTestApp({ seedSize: 0 })
    const res = await request(app).get('/api/health').expect(200)
    expect(res.body.data.status).toBe('ok')
  })
})
