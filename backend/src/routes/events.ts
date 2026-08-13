// SSE 事件流路由：GET /api/events

import { Router } from 'express'
import type { EventBus } from '../services/event-bus'

export function createEventsRouter(bus: EventBus): Router {
  const router = Router()

  router.get('/events', (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8')
    res.setHeader('Cache-Control', 'no-cache, no-transform')
    res.setHeader('Connection', 'keep-alive')
    res.setHeader('X-Accel-Buffering', 'no')
    res.flushHeaders()
    bus.addClient(res)
    req.on('close', () => {
      res.end()
    })
  })

  return router
}
