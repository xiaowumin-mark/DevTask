// 开发环境随机失败模拟中间件：
// 通过环境变量 DEV_FAIL_RATE（0~1）控制失败概率，用于验证前端乐观更新回滚。

import type { NextFunction, Request, Response } from 'express'

const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE'])

export function devFailureSimulator(failRate: number) {
  if (failRate <= 0) {
    return (_req: Request, _res: Response, next: NextFunction) => next()
  }
  return (req: Request, res: Response, next: NextFunction) => {
    const isTaskMutation = req.path.startsWith('/tasks') && MUTATING_METHODS.has(req.method)
    if (isTaskMutation && Math.random() < failRate) {
      res.status(500).json({
        success: false,
        error: {
          code: 'SIMULATED_FAILURE',
          message: '模拟的后端随机失败（DEV_FAIL_RATE 触发）',
        },
      })
      return
    }
    next()
  }
}
