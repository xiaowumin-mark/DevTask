// SSE 客户端：引用计数管理连接生命周期 + 指数退避自动重连

import { ref, type Ref } from 'vue'
import type { TaskEvent, TaskEventType } from '@devtask/shared'

export type StreamStatus = 'idle' | 'connecting' | 'connected' | 'reconnecting' | 'closed'

export const TASK_EVENT_TYPES: readonly TaskEventType[] = [
  'task.created',
  'task.updated',
  'task.deleted',
  'tasks.imported',
]

const INITIAL_RETRY_DELAY_MS = 1000
const MAX_RETRY_DELAY_MS = 30_000

type EventHandler = (event: TaskEvent) => void

export class TaskEventStream {
  private source: EventSource | null = null
  private refCount = 0
  private retryTimer: ReturnType<typeof setTimeout> | null = null
  private retryDelayMs = INITIAL_RETRY_DELAY_MS
  private handlers = new Map<TaskEventType, Set<EventHandler>>()
  private statusValue: Ref<StreamStatus> = ref('idle')

  get status(): Ref<StreamStatus> {
    return this.statusValue
  }

  connect(): void {
    this.refCount += 1
    if (this.refCount === 1) this.open()
  }

  /** 断开引用；带 3s 宽限期，避免路由切换瞬间反复重连 */
  disconnect(): void {
    this.refCount = Math.max(0, this.refCount - 1)
    if (this.refCount !== 0) return
    this.clearRetryTimer()
    this.retryTimer = setTimeout(() => {
      this.retryTimer = null
      if (this.refCount === 0) this.stop()
    }, 3000)
  }

  reconnect(): void {
    if (this.refCount > 0) this.open()
  }

  on(type: TaskEventType, handler: EventHandler): () => void {
    let set = this.handlers.get(type)
    if (set === undefined) {
      set = new Set()
      this.handlers.set(type, set)
    }
    set.add(handler)
    return () => {
      set.delete(handler)
    }
  }

  private open(): void {
    this.clearRetryTimer()
    if (this.source !== null) this.source.close()
    this.statusValue.value = 'connecting'

    const source = new EventSource('/api/events')
    this.source = source
    for (const type of TASK_EVENT_TYPES) {
      source.addEventListener(type, (raw) => {
        let parsed: TaskEvent | null = null
        try {
          parsed = JSON.parse((raw as MessageEvent).data) as TaskEvent
        } catch {
          return
        }
        if (parsed !== null) this.emit(type, parsed)
      })
    }
    source.onopen = () => {
      this.statusValue.value = 'connected'
      this.retryDelayMs = INITIAL_RETRY_DELAY_MS
    }
    source.onerror = () => {
      source.close()
      if (this.source === source) this.source = null
      if (this.refCount === 0) {
        this.statusValue.value = 'closed'
        return
      }
      this.scheduleReconnect()
    }
  }

  private scheduleReconnect(): void {
    this.clearRetryTimer()
    this.statusValue.value = 'reconnecting'
    this.retryTimer = setTimeout(() => {
      this.retryTimer = null
      if (this.refCount > 0) this.open()
    }, this.retryDelayMs)
    this.retryDelayMs = Math.min(this.retryDelayMs * 2, MAX_RETRY_DELAY_MS)
  }

  private stop(): void {
    this.clearRetryTimer()
    if (this.source !== null) {
      this.source.close()
      this.source = null
    }
    this.statusValue.value = 'closed'
    this.retryDelayMs = INITIAL_RETRY_DELAY_MS
  }

  private clearRetryTimer(): void {
    if (this.retryTimer !== null) {
      clearTimeout(this.retryTimer)
      this.retryTimer = null
    }
  }

  private emit(type: TaskEventType, event: TaskEvent): void {
    const set = this.handlers.get(type)
    if (set !== undefined) {
      for (const handler of set) handler(event)
    }
  }
}

/** 应用级单例 */
export const taskEventStream = new TaskEventStream()
