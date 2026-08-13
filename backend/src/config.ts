// 后端配置：全部来自环境变量，便于开发 / 测试 / E2E 隔离

import path from 'node:path'

export interface AppConfig {
  port: number
  /** 数据文件绝对路径 */
  dataFile: string
  /** 首次启动时生成的种子任务数量（0 表示不生成） */
  seedSize: number
  /** 种子随机数种子（保证种子数据可复现） */
  seed: number
  /** 0 ~ 1，模拟随机失败概率（仅开发环境使用） */
  failRate: number
}

const DEFAULT_DATA_FILE = path.resolve(__dirname, '..', 'data', 'tasks.json')

function parsePositiveInt(value: string | undefined, fallback: number): number {
  if (value === undefined || value === '') return fallback
  if (!/^\d+$/.test(value)) return fallback
  const parsed = Number(value)
  return Number.isSafeInteger(parsed) ? parsed : fallback
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const port = parsePositiveInt(env.PORT, 8787) || 8787
  const seedSize = parsePositiveInt(env.SEED_SIZE, 1200)
  const seed = parsePositiveInt(env.SEED, 20240601)

  const rawFailRate = Number(env.DEV_FAIL_RATE ?? '0')
  const failRate =
    Number.isFinite(rawFailRate) && rawFailRate > 0 && rawFailRate <= 1 ? rawFailRate : 0

  const dataFile = env.DATA_FILE ? path.resolve(env.DATA_FILE) : DEFAULT_DATA_FILE

  return { port, dataFile, seedSize, seed, failRate }
}
