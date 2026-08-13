import { describe, expect, it } from 'vitest'
import { normalizeTaskForImport, validateExportFile } from '../src/import'
import type { ExportFile, Task } from '../src/types'
import { makeTask } from './helpers'

const NOW = '2024-06-15T08:00:00.000Z'

describe('normalizeTaskForImport', () => {
  it('合法任务原样保留并归一化（trim 等）', () => {
    const raw = {
      id: 't1',
      version: 3,
      title: '  修复登录问题 ',
      description: '',
      status: 'done',
      priority: 'high',
      tags: [' bug ', 'api'],
      assignee: null,
      createdAt: '2024-06-01T08:00:00.000Z',
      updatedAt: '2024-06-02T08:00:00.000Z',
      dueDate: null,
      estimatedMinutes: 60,
      completedAt: '2024-06-02T08:00:00.000Z',
    }
    const result = normalizeTaskForImport(raw, 0, NOW)
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.value.title).toBe('修复登录问题')
      expect(result.value.tags).toEqual(['bug', 'api'])
      expect(result.value.version).toBe(3)
    }
  })

  it('缺失可选字段时使用默认值', () => {
    const result = normalizeTaskForImport({ id: 't2', title: '只有标题' }, 0, NOW)
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.value.status).toBe('todo')
      expect(result.value.priority).toBe('medium')
      expect(result.value.tags).toEqual([])
      expect(result.value.createdAt).toBe(NOW)
      expect(result.value.version).toBe(1)
    }
  })

  it('缺 id 或 id 非法时报错并带序号', () => {
    const missing = normalizeTaskForImport({ title: '无 id' }, 4, NOW)
    expect(missing.ok).toBe(false)
    if (!missing.ok) {
      expect(missing.issues[0]?.index).toBe(4)
      expect(missing.issues[0]?.path).toBe('id')
    }
    expect(normalizeTaskForImport({ id: '  ', title: 'x' }, 0, NOW).ok).toBe(false)
  })

  it('非法 status / priority 报错', () => {
    expect(normalizeTaskForImport({ id: 't', title: 'x', status: 'archived' }, 0, NOW).ok).toBe(false)
    expect(normalizeTaskForImport({ id: 't', title: 'x', priority: 'urgent' }, 0, NOW).ok).toBe(false)
  })

  it('非法时间字段报错', () => {
    const result = normalizeTaskForImport({ id: 't', title: 'x', createdAt: '昨天' }, 0, NOW)
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.issues[0]?.path).toBe('createdAt')
  })

  it('done 状态自动补全 completedAt，非 done 状态清空 completedAt', () => {
    const done = normalizeTaskForImport(
      {
        id: 't',
        title: 'x',
        status: 'done',
        createdAt: '2024-06-01T08:00:00.000Z',
        updatedAt: '2024-06-02T08:00:00.000Z',
      },
      0,
      NOW,
    )
    if (done.ok) expect(done.value.completedAt).toBe('2024-06-02T08:00:00.000Z')

    const todo = normalizeTaskForImport(
      { id: 't', title: 'x', status: 'todo', completedAt: '2024-06-02T08:00:00.000Z' },
      0,
      NOW,
    )
    if (todo.ok) expect(todo.value.completedAt).toBeNull()
  })

  it('updatedAt 早于 createdAt 时回退为 createdAt', () => {
    const result = normalizeTaskForImport(
      {
        id: 't',
        title: 'x',
        createdAt: '2024-06-05T08:00:00.000Z',
        updatedAt: '2024-06-01T08:00:00.000Z',
      },
      0,
      NOW,
    )
    if (result.ok) expect(result.value.updatedAt).toBe('2024-06-05T08:00:00.000Z')
  })

  it('非法 dueDate / estimatedMinutes 报错', () => {
    expect(normalizeTaskForImport({ id: 't', title: 'x', dueDate: '2024-02-30' }, 0, NOW).ok).toBe(false)
    expect(normalizeTaskForImport({ id: 't', title: 'x', estimatedMinutes: -3 }, 0, NOW).ok).toBe(false)
  })
})

describe('validateExportFile', () => {
  function exportFile(tasks: Task[]): ExportFile {
    return { format: 'devtask-export', version: 1, exportedAt: NOW, count: tasks.length, tasks }
  }

  it('接受合法导出文件', () => {
    const file = exportFile([makeTask({ id: 't1' }), makeTask({ id: 't2' })])
    const result = validateExportFile(file)
    expect(result.ok).toBe(true)
    if (result.ok) expect(result.value.tasks).toHaveLength(2)
  })

  it('兼容 { success: true, data } 包裹格式', () => {
    const file = exportFile([makeTask({ id: 't1' })])
    const result = validateExportFile({ success: true, data: file })
    expect(result.ok).toBe(true)
  })

  it('重复 id 报错并指出两个位置', () => {
    const file = exportFile([makeTask({ id: 'dup' }), makeTask({ id: 'dup' })])
    const result = validateExportFile(file)
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.issues.join('')).toContain('第 2 条')
  })

  it('错误信息包含数据序号与字段路径', () => {
    const bad = [{ id: 'ok', title: 'ok' }, { id: 'bad', title: 'ok', status: 'wrong' }]
    const result = validateExportFile({ tasks: bad })
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.issues.join('')).toContain('第 2 条')
      expect(result.issues.join('')).toContain('status')
    }
  })

  it('非对象 / 缺 tasks 数组时报错', () => {
    expect(validateExportFile(null).ok).toBe(false)
    expect(validateExportFile([1, 2]).ok).toBe(false)
    expect(validateExportFile({ foo: 1 }).ok).toBe(false)
  })

  it('format 不匹配时报错', () => {
    expect(validateExportFile({ format: 'other', tasks: [] }).ok).toBe(false)
  })

  it('任务数量超过上限时报错', () => {
    const many = Array.from({ length: 100_001 }, () => makeTask())
    expect(validateExportFile({ tasks: many }).ok).toBe(false)
  })
})
