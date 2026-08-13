// 页面级实时更新：挂载时连接 SSE，卸载时注销监听并断开（引用计数 + 宽限期）

import { onMounted, onUnmounted } from 'vue'
import type { TaskEvent } from '@devtask/shared'
import { TASK_EVENT_TYPES, taskEventStream } from '../api/events'
import { useKanbanStore } from '../stores/kanban'
import { useMetaStore } from '../stores/meta'
import { useStatsStore } from '../stores/stats'
import { useTasksStore } from '../stores/tasks'

export function useLiveTasks(): void {
  const tasks = useTasksStore()
  const stats = useStatsStore()
  const kanban = useKanbanStore()
  const meta = useMetaStore()

  const handler = (event: TaskEvent) => {
    switch (event.type) {
      case 'task.created':
        tasks.onTaskCreated()
        stats.scheduleRefresh()
        kanban.scheduleRefresh()
        meta.scheduleRefresh()
        break
      case 'task.updated':
        tasks.onTaskUpdated(event.task)
        stats.scheduleRefresh()
        kanban.scheduleRefresh()
        break
      case 'task.deleted':
        tasks.onTaskDeleted(event.task)
        stats.scheduleRefresh()
        kanban.scheduleRefresh()
        break
      case 'tasks.imported':
        void tasks.forceRefresh()
        stats.scheduleRefresh()
        kanban.scheduleRefresh()
        meta.scheduleRefresh()
        break
    }
  }

  const offs: Array<() => void> = []
  for (const type of TASK_EVENT_TYPES) {
    offs.push(taskEventStream.on(type, handler))
  }

  onMounted(() => taskEventStream.connect())
  onUnmounted(() => {
    for (const off of offs) off()
    taskEventStream.disconnect()
  })
}
