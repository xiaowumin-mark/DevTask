// DevTask 后端服务入口

import { createApp } from './app'
import { loadConfig } from './config'

process.on('unhandledRejection', (reason) => {
  console.error('[devtask] unhandledRejection:', reason)
})
process.on('uncaughtException', (err) => {
  console.error('[devtask] uncaughtException:', err)
  process.exit(1)
})

async function main(): Promise<void> {
  const config = loadConfig()
  const { app, bus, init } = await createApp({
    dataFile: config.dataFile,
    seedSize: config.seedSize,
    seed: config.seed,
    failRate: config.failRate,
  })

  const server = app.listen(config.port, () => {
    console.log(`[devtask] API 服务已启动: http://localhost:${config.port}`)
    console.log(
      `[devtask] 数据文件: ${config.dataFile}（${init.count} 条任务${init.seeded ? '，已生成种子数据' : ''}）`,
    )
    if (config.failRate > 0) {
      console.log(`[devtask] 已启用随机失败模拟: DEV_FAIL_RATE=${config.failRate}`)
    }
  })

  const shutdown = () => {
    console.log('[devtask] 正在关闭...')
    bus.close()
    server.close(() => process.exit(0))
    setTimeout(() => process.exit(0), 3000).unref()
  }
  process.on('SIGINT', shutdown)
  process.on('SIGTERM', shutdown)
}

main().catch((err) => {
  console.error('[devtask] 启动失败:', err)
  process.exit(1)
})
