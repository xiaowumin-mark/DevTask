import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { TaskEventStream } from '../src/api/events'

class FakeEventSource {
  static instances: FakeEventSource[] = []

  url: string
  closed = false
  onopen: (() => void) | null = null
  onerror: (() => void) | null = null
  private listeners = new Map<string, (event: MessageEvent) => void>()

  constructor(url: string) {
    this.url = url
    FakeEventSource.instances.push(this)
  }

  addEventListener(type: string, handler: (event: MessageEvent) => void): void {
    this.listeners.set(type, handler)
  }

  close(): void {
    this.closed = true
  }

  emitOpen(): void {
    this.onopen?.()
  }

  emitError(): void {
    this.onerror?.()
  }

  emit(type: string, rawData: string): void {
    const handler = this.listeners.get(type)
    handler?.(new MessageEvent(type, { data: rawData }))
  }
}

beforeEach(() => {
  vi.useFakeTimers()
  FakeEventSource.instances = []
  vi.stubGlobal('EventSource', FakeEventSource)
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('TaskEventStream', () => {
  it('首个连接建立 EventSource，open 后状态为 connected', () => {
    const stream = new TaskEventStream()
    stream.connect()
    expect(FakeEventSource.instances).toHaveLength(1)
    expect(FakeEventSource.instances[0]?.url).toBe('/api/events')
    expect(stream.status.value).toBe('connecting')

    FakeEventSource.instances[0]?.emitOpen()
    expect(stream.status.value).toBe('connected')
  })

  it('错误后自动重连；成功打开过会重置退避，未打开则指数加倍', () => {
    const stream = new TaskEventStream()
    stream.connect()
    FakeEventSource.instances[0]?.emitOpen()
    FakeEventSource.instances[0]?.emitError()
    expect(stream.status.value).toBe('reconnecting')

    // 第 1 次重连（1s 后）
    vi.advanceTimersByTime(1000)
    expect(FakeEventSource.instances).toHaveLength(2)
    FakeEventSource.instances[1]?.emitOpen()
    expect(stream.status.value).toBe('connected')

    // 再次失败：因为成功打开过，退避重置 -> 1s 后重连
    FakeEventSource.instances[1]?.emitError()
    vi.advanceTimersByTime(999)
    expect(FakeEventSource.instances).toHaveLength(2)
    vi.advanceTimersByTime(1)
    expect(FakeEventSource.instances).toHaveLength(3)

    // 第三次失败：这次没打开过，退避加倍 -> 2s 后重连
    FakeEventSource.instances[2]?.emitError()
    vi.advanceTimersByTime(1999)
    expect(FakeEventSource.instances).toHaveLength(3)
    vi.advanceTimersByTime(1)
    expect(FakeEventSource.instances).toHaveLength(4)
  })

  it('引用计数归零后宽限期结束才真正关闭', () => {
    const stream = new TaskEventStream()
    stream.connect()
    FakeEventSource.instances[0]?.emitOpen()

    stream.disconnect()
    vi.advanceTimersByTime(2999)
    expect(FakeEventSource.instances[0]?.closed).toBe(false)

    vi.advanceTimersByTime(1)
    expect(FakeEventSource.instances[0]?.closed).toBe(true)
    expect(stream.status.value).toBe('closed')
  })

  it('事件解析后分发给对应类型的监听器，off 后不再分发', () => {
    const stream = new TaskEventStream()
    const handler = vi.fn()
    const off = stream.on('task.created', handler)
    stream.connect()
    const source = FakeEventSource.instances[0]
    const payload = JSON.stringify({ type: 'task.created', task: { id: '1', title: 'x' } })
    source?.emit('task.created', payload)
    expect(handler).toHaveBeenCalledTimes(1)
    expect(handler).toHaveBeenCalledWith({ type: 'task.created', task: { id: '1', title: 'x' } })

    off()
    source?.emit('task.created', JSON.stringify({ type: 'task.created', task: { id: '2', title: 'y' } }))
    expect(handler).toHaveBeenCalledTimes(1)
  })

  it('非法事件数据被忽略而不抛出异常', () => {
    const stream = new TaskEventStream()
    const handler = vi.fn()
    stream.on('task.updated', handler)
    stream.connect()
    const source = FakeEventSource.instances[0]
    expect(() => source?.emit('task.updated', '{broken json')).not.toThrow()
    expect(handler).not.toHaveBeenCalled()
  })
})
