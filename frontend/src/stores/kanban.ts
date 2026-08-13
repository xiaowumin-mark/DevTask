// 看板 store：按状态分列的列表 + 拖拽移动的乐观更新与回滚

import { ref } from 'vue'
import { defineStore } from 'pinia'
import {
  STATUS_LABELS,
  TASK_STATUSES,
  type Task,
  type TaskStatus,
} from '@devtask/shared'
import { listTasks, updateTask } from '../api/tasks'
import { ApiError, toApiError } from '../api/client'
import { useUiStore } from './ui'

const KANBAN_PAGE_SIZE = 100 // 与后端 pageSize 上限（PAGE_SIZE_MAX）保持一致

type ColumnMap = Record<TaskStatus, Task[]>
type TotalMap = Record<TaskStatus, number>

function emptyColumns(): ColumnMap {
  return { todo: [], 'in-progress': [], done: [] }
}

function emptyTotals(): TotalMap {
  return { todo: 0, 'in-progress': 0, done: 0 }
}

export const useKanbanStore = defineStore('kanban', () => {
  const ui = useUiStore()

  const columns = ref<ColumnMap>(emptyColumns())
  const totals = ref<TotalMap>(emptyTotals())
  const loading = ref(false)
  const error = ref<ApiError | null>(null)
  let refreshTimer: ReturnType<typeof setTimeout> | null = null

  async function load(): Promise<void> {
    loading.value = true
    error.value = null
    try {
      const results = await Promise.all(
        TASK_STATUSES.map(async (status) => ({
          status,
          page: await listTasks({ status, pageSize: KANBAN_PAGE_SIZE, sort: 'updatedAt', order: 'desc' }),
        })),
      )
      const nextColumns = emptyColumns()
      const nextTotals = emptyTotals()
      for (const { status, page } of results) {
        nextColumns[status] = page.items
        nextTotals[status] = page.total
      }
      columns.value = nextColumns
      totals.value = nextTotals
    } catch (err) {
      error.value = toApiError(err)
      ui.notify('error', `加载看板失败: ${error.value.message}`)
    } finally {
      loading.value = false
    }
  }

  function scheduleRefresh(ms = 400): void {
    if (refreshTimer !== null) clearTimeout(refreshTimer)
    refreshTimer = setTimeout(() => {
      refreshTimer = null
      void load()
    }, ms)
  }

  /**
   * 移动任务卡片（乐观更新）：
   * 1. 立即在 UI 上移动
   * 2. 请求后端（携带旧 version）
   * 3. 失败 -> 回滚并提示；409 冲突 -> 重新加载看板
   */
  async function moveCard(taskId: string, targetStatus: TaskStatus): Promise<void> {
    const source = (TASK_STATUSES as readonly TaskStatus[]).find((status) =>
      columns.value[status].some((task) => task.id === taskId),
    )
    if (source === undefined || source === targetStatus) return

    const sourceList = columns.value[source]
    const targetList = columns.value[targetStatus]
    const index = sourceList.findIndex((task) => task.id === taskId)
    const card = sourceList[index]
    if (card === undefined) return

    const snapshot: Partial<ColumnMap> = {
      [source]: [...sourceList],
      [targetStatus]: [...targetList],
    }

    // 1. 乐观移动
    columns.value = {
      ...columns.value,
      [source]: sourceList.filter((task) => task.id !== taskId),
      [targetStatus]: [{ ...card, status: targetStatus }, ...targetList],
    }

    // 2. 请求后端
    try {
      const updated = await updateTask(taskId, { version: card.version, status: targetStatus })
      const target = columns.value[targetStatus]
      const updatedIndex = target.findIndex((task) => task.id === taskId)
      if (updatedIndex !== -1) {
        const next = [...target]
        next[updatedIndex] = updated
        columns.value = { ...columns.value, [targetStatus]: next }
      }
      ui.notify('success', `任务「${updated.title}」已移动到「${STATUS_LABELS[targetStatus]}」`)
    } catch (err) {
      // 3. 回滚
      columns.value = {
        ...columns.value,
        [source]: snapshot[source] ?? [],
        [targetStatus]: snapshot[targetStatus] ?? [],
      }
      const apiError = toApiError(err)
      if (apiError.code === 'VERSION_CONFLICT') {
        ui.notify('error', '该任务已经被其他操作修改，请重新加载后再保存')
        await load()
      } else {
        ui.notify('error', `移动任务失败: ${apiError.message}`)
      }
    }
  }

  return { columns, totals, loading, error, load, scheduleRefresh, moveCard }
})
