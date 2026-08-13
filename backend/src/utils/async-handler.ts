// 将 async 路由处理器包成 Express 4 可捕获错误的形式

import type { NextFunction, Request, RequestHandler, Response } from 'express'

type AsyncRoute = (req: Request, res: Response) => Promise<void>

export function asyncHandler(handler: AsyncRoute): RequestHandler {
  return (req: Request, res: Response, next: NextFunction) => {
    handler(req, res).catch(next)
  }
}
