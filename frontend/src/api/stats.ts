import { request } from './client'
import type { TaskStats } from '@devtask/shared'

export function getStats(): Promise<TaskStats> {
  return request('/api/stats')
}
