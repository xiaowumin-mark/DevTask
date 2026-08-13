import { describe, expect, it } from 'vitest'
import type { LocationQuery } from 'vue-router'
import { mergeQuery, parseTaskQuery, queryKey, serializeTaskQuery } from '../src/utils/query'

function locationQuery(raw: Record<string, unknown>): LocationQuery {
  return raw as LocationQuery
}

describe('parseTaskQuery', () => {
  it('空 query 解析为默认值（全部未设置）', () => {
    expect(parseTaskQuery(locationQuery({}))).toEqual({})
  })

  it('解析完整参数', () => {
    const parsed = parseTaskQuery(
      locationQuery({
        search: ' bug ',
        status: 'in-progress',
        priority: 'high',
        tag: 'api',
        assignee: '张伟',
        overdue: 'true',
        sort: 'createdAt',
        order: 'asc',
        page: '2',
        pageSize: '50',
      }),
    )
    expect(parsed).toEqual({
      search: 'bug',
      status: 'in-progress',
      priority: 'high',
      tag: 'api',
      assignee: '张伟',
      overdue: true,
      sort: 'createdAt',
      order: 'asc',
      page: 2,
      pageSize: 50,
    })
  })

  it('非法枚举值被忽略', () => {
    const parsed = parseTaskQuery(
      locationQuery({ status: 'archived', priority: 'urgent', sort: 'nope', order: 'up' }),
    )
    expect(parsed.status).toBeUndefined()
    expect(parsed.priority).toBeUndefined()
    expect(parsed.sort).toBeUndefined()
    expect(parsed.order).toBeUndefined()
  })

  it('非法分页参数回退默认值', () => {
    expect(parseTaskQuery(locationQuery({ page: '0' })).page).toBeUndefined()
    expect(parseTaskQuery(locationQuery({ page: 'abc' })).page).toBeUndefined()
    expect(parseTaskQuery(locationQuery({ page: '-3' })).page).toBeUndefined()
    expect(parseTaskQuery(locationQuery({ page: '999999999' })).page).toBe(1_000_000)
  })

  it('overdue 仅接受 true/false', () => {
    expect(parseTaskQuery(locationQuery({ overdue: 'true' })).overdue).toBe(true)
    expect(parseTaskQuery(locationQuery({ overdue: 'false' })).overdue).toBe(false)
    expect(parseTaskQuery(locationQuery({ overdue: 'yes' })).overdue).toBeUndefined()
  })

  it('assignee 空字符串表示「未分配」筛选', () => {
    expect(parseTaskQuery(locationQuery({ assignee: '' })).assignee).toBe('')
  })
})

describe('serializeTaskQuery', () => {
  it('省略默认值，输出干净 URL', () => {
    expect(
      serializeTaskQuery({ page: 1, pageSize: 20, sort: 'updatedAt', order: 'desc' }),
    ).toEqual({})
  })

  it('序列化非默认参数', () => {
    const out = serializeTaskQuery({
      search: 'bug',
      status: 'in-progress',
      priority: 'high',
      tag: 'api',
      assignee: '张伟',
      overdue: true,
      sort: 'createdAt',
      order: 'asc',
      page: 2,
      pageSize: 10,
    })
    expect(out).toEqual({
      search: 'bug',
      status: 'in-progress',
      priority: 'high',
      tag: 'api',
      assignee: '张伟',
      overdue: 'true',
      sort: 'createdAt',
      order: 'asc',
      page: '2',
      pageSize: '10',
    })
  })

  it('序列化 -> 解析 round-trip 稳定', () => {
    const query = {
      search: '看板',
      status: 'in-progress' as const,
      priority: 'critical' as const,
      tag: 'frontend',
      assignee: '王强',
      overdue: true,
      sort: 'dueDate' as const,
      order: 'asc' as const,
      page: 3,
      pageSize: 50,
    }
    const serialized = serializeTaskQuery(query)
    const parsed = parseTaskQuery(locationQuery(serialized))
    expect(parsed).toEqual(query)
  })
})

describe('mergeQuery', () => {
  it('筛选变化时重置页码', () => {
    const merged = mergeQuery({ page: 5, status: 'todo' }, { status: 'done' }, true)
    expect(merged.page).toBeUndefined()
    expect(merged.status).toBe('done')
  })

  it('翻页时保留筛选条件', () => {
    const merged = mergeQuery({ status: 'done', page: 1 }, { page: 2 }, false)
    expect(merged.page).toBe(2)
    expect(merged.status).toBe('done')
  })
})

describe('queryKey', () => {
  it('等价查询生成相同 key', () => {
    expect(queryKey({ status: 'todo' })).toBe(queryKey({ status: 'todo' }))
    expect(queryKey({ status: 'todo' })).not.toBe(queryKey({ status: 'done' }))
    expect(queryKey({})).toBe(queryKey({ page: 1, pageSize: 20, sort: 'updatedAt', order: 'desc' }))
    expect(queryKey({ assignee: undefined })).not.toBe(queryKey({ assignee: '' }))
  })
})
