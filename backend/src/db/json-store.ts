// 本地 JSON 文件存储：
// - 写操作通过内部队列串行化，避免并发写相互覆盖
// - 先写临时文件 + fsync，再原子 rename 替换，避免写入过程中崩溃导致文件损坏

import fs from 'node:fs'
import path from 'node:path'
import type { Task } from '@devtask/shared'

export interface StoreFile {
  schemaVersion: 1
  tasks: Task[]
}

export class JsonStore {
  private queue: Promise<void> = Promise.resolve()

  constructor(private readonly filePath: string) {}

  /** 读取数据文件；不存在时返回 null（由调用方决定是否生成种子数据） */
  async load(): Promise<StoreFile | null> {
    if (!fs.existsSync(this.filePath)) return null
    let text: string
    try {
      text = await fs.promises.readFile(this.filePath, 'utf8')
    } catch (err) {
      throw new Error(`无法读取数据文件 ${this.filePath}: ${messageOf(err)}`)
    }
    try {
      const parsed: unknown = JSON.parse(text)
      if (
        typeof parsed !== 'object' ||
        parsed === null ||
        !Array.isArray((parsed as { tasks?: unknown }).tasks)
      ) {
        throw new Error('文件结构无效（缺少 tasks 数组）')
      }
      return parsed as StoreFile
    } catch (err) {
      throw new Error(
        `数据文件已损坏: ${this.filePath}（${messageOf(err)}）。请修复或删除该文件后重新启动。`,
      )
    }
  }

  /** 将数据写入队列（串行执行，失败不影响后续写入） */
  async save(data: StoreFile): Promise<void> {
    const content = JSON.stringify(data, null, 2)
    const run = () => this.writeAtomic(content)
    this.queue = this.queue.then(run, run)
    await this.queue
  }

  private async writeAtomic(content: string): Promise<void> {
    const dir = path.dirname(this.filePath)
    await fs.promises.mkdir(dir, { recursive: true })
    const tmpPath = `${this.filePath}.${process.pid}.${Date.now()}.tmp`
    const handle = await fs.promises.open(tmpPath, 'w')
    try {
      await handle.writeFile(content, 'utf8')
      await handle.sync()
    } finally {
      await handle.close()
    }
    await fs.promises.rename(tmpPath, this.filePath)
  }
}

function messageOf(err: unknown): string {
  return err instanceof Error ? err.message : String(err)
}
