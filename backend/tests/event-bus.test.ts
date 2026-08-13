import { describe, expect, it } from 'vitest'
import type { Response } from 'express'
import { EventBus } from '../src/services/event-bus'

class FakeResponse {
  writes: string[] = []
  ended = false
  private onCloseHandler: (() => void) | null = null

  write(chunk: string): boolean {
    this.writes.push(chunk)
    return true
  }

  end(): void {
    this.ended = true
  }

  on(event: string, handler: () => void): this {
    if (event === 'close') this.onCloseHandler = handler
    return this
  }

  emitClose(): void {
    this.onCloseHandler?.()
  }
}

const asResponse = (fake: FakeResponse) => fake as unknown as Response

describe('EventBus', () => {
  it('向已连接客户端广播 SSE 事件', () => {
    const bus = new EventBus()
    const client = new FakeResponse()
    bus.addClient(asResponse(client))
    expect(client.writes.join('')).toContain('retry: 3000')

    bus.publish({ type: 'task.created', task: { id: '1' } as never })
    const payload = client.writes.join('')
    expect(payload).toContain('event: task.created')
    expect(payload).toContain('"id":"1"')
    bus.close()
  })

  it('客户端断开后不再收到广播', () => {
    const bus = new EventBus()
    const client = new FakeResponse()
    bus.addClient(asResponse(client))
    client.emitClose()
    expect(bus.clientCount()).toBe(0)
    bus.publish({ type: 'tasks.imported', count: 1 })
    // 断开后没有新增写入
    expect(client.writes.length).toBe(1)
    bus.close()
  })

  it('close 会结束所有客户端连接', () => {
    const bus = new EventBus()
    const a = new FakeResponse()
    const b = new FakeResponse()
    bus.addClient(asResponse(a))
    bus.addClient(asResponse(b))
    bus.close()
    expect(a.ended).toBe(true)
    expect(b.ended).toBe(true)
    expect(bus.clientCount()).toBe(0)
  })
})
