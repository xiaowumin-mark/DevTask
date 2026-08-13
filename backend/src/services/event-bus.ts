// SSE 事件总线：向所有已连接客户端广播任务事件

import type { Response } from 'express'
import type { TaskEvent } from '@devtask/shared'

const HEARTBEAT_INTERVAL_MS = 25_000

export class EventBus {
  private clients = new Set<Response>()
  private heartbeat: NodeJS.Timeout | null = null

  addClient(res: Response): void {
    this.clients.add(res)
    res.on('close', () => {
      this.clients.delete(res)
    })
    if (this.heartbeat === null) {
      this.heartbeat = setInterval(() => {
        this.writeAll(': ping\n\n')
      }, HEARTBEAT_INTERVAL_MS)
    }
    res.write('retry: 3000\n\n')
  }

  clientCount(): number {
    return this.clients.size
  }

  publish(event: TaskEvent): void {
    const payload = `event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`
    this.writeAll(payload)
  }

  private writeAll(payload: string): void {
    for (const client of this.clients) {
      try {
        client.write(payload)
      } catch {
        this.clients.delete(client)
      }
    }
  }

  close(): void {
    if (this.heartbeat !== null) {
      clearInterval(this.heartbeat)
      this.heartbeat = null
    }
    for (const client of this.clients) {
      try {
        client.end()
      } catch {
        // 忽略关闭失败
      }
    }
    this.clients.clear()
  }
}
