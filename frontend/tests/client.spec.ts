import { afterEach, describe, expect, it, vi } from 'vitest'
import { ApiError, request } from '../src/api/client'

function jsonResponse(body: unknown, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  } as unknown as Response
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('request 客户端', () => {
  it('成功响应解包 data', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => jsonResponse({ success: true, data: { hello: 'world' } })),
    )
    const data = await request<{ hello: string }>('/api/x')
    expect(data).toEqual({ hello: 'world' })
  })

  it('失败响应抛出带稳定错误码的 ApiError', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        jsonResponse(
          { success: false, error: { code: 'TASK_NOT_FOUND', message: '任务不存在' } },
          404,
        ),
      ),
    )
    await expect(request('/api/tasks/nope')).rejects.toMatchObject({
      name: 'ApiError',
      code: 'TASK_NOT_FOUND',
      status: 404,
    })
  })

  it('非 JSON 响应抛出 BAD_RESPONSE', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        return {
          ok: true,
          status: 200,
          json: async () => {
            throw new Error('not json')
          },
        } as unknown as Response
      }),
    )
    await expect(request('/api/x')).rejects.toMatchObject({ code: 'BAD_RESPONSE' })
  })

  it('超时抛出 TIMEOUT', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(
        (_url: string, init?: RequestInit) =>
          new Promise<Response>((_resolve, reject) => {
            init?.signal?.addEventListener('abort', () => {
              const err = new Error('Aborted')
              err.name = 'AbortError'
              reject(err)
            })
          }),
      ),
    )
    await expect(request('/api/x', { timeoutMs: 20 })).rejects.toMatchObject({ code: 'TIMEOUT' })
  })

  it('网络断开抛出 NETWORK_ERROR', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new TypeError('fetch failed')
      }),
    )
    await expect(request('/api/x')).rejects.toMatchObject({ code: 'NETWORK_ERROR' })
  })

  it('非标准错误体包装为 UNKNOWN ApiError', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse({ foo: 'bar' }, 500)))
    await expect(request('/api/x')).rejects.toMatchObject({ code: 'UNKNOWN', status: 500 })
  })

  it('ApiError 携带 message 与 details', async () => {
    const err = new ApiError('VALIDATION_ERROR', '标题不能为空', 400, { issues: [] })
    expect(err.message).toBe('标题不能为空')
    expect(err.details).toEqual({ issues: [] })
  })
})
