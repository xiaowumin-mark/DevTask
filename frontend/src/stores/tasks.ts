// 任务列表 store：查询状态 + 分页结果 + 请求竞态保护 + 多选 + SSE 增量更新

import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import type { Paginated, Task, TaskPriority, TaskQuery, TaskStatus } from '@devtask/shared'
import * as api from '../api/tasks'
import { ApiError, toApiError } from '../api/client'
import { queryKey } from '../utils/query'
import { useUiStore } from './ui'

export const useTasksStore = defineStore('tasks', () => {
  const ui = useUiStore()

  const query = ref<TaskQuery>({})
  const result = ref<Paginated<Task> | null>(null)
  const loading = ref(false)
  const error = ref<ApiError | null>(null)
  const selectedIds = ref<Set<string>>(new Set())

  let requestSeq = 0
  let debounceTimer: ReturnType<typeof setTimeout> | null = null
  /** 由视图注册：页码越界回退时同步 URL */
  let urlSync: ((patch: Partial<TaskQuery>) => void) | null = null
  /** 是否已完成首次同步（首次挂载即使查询为空也必须拉取） */
  let hasSynced = false

  const selectedCount = computed(() => selectedIds.value.size)
  const allCurrentPageSelected = computed(() => {
    const items = result.value?.items ?? []
    return items.length > 0 && items.every((task) => selectedIds.value.has(task.id))
  })

  function registerUrlSync(fn: (patch: Partial<TaskQuery>) => void): void {
    urlSync = fn
  }

  function clearDebounceTimer(): void {
    if (debounceTimer !== null) {
      clearTimeout(debounceTimer)
      debounceTimer = null
    }
  }

  /** URL 变化 -> 同步查询状态（相同则跳过，避免重复请求；首次同步必然拉取） */
  function syncFromQuery(next: TaskQuery, debounceMs = 0): void {
    const changed = !hasSynced || queryKey(query.value) !== queryKey(next)
    hasSynced = true
    if (!changed) return
    query.value = next
    void fetchList(debounceMs)
  }

  async function fetchList(debounceMs = 0): Promise<void> {
    clearDebounceTimer()
    if (debounceMs > 0) {
      debounceTimer = setTimeout(() => {
        debounceTimer = null
        void doFetch()
      }, debounceMs)
      return
    }
    await doFetch()
  }

  async function doFetch(): Promise<void> {
    const seq = ++requestSeq
    loading.value = true
    error.value = null
    try {
      const data = await api.listTasks(query.value)
      if (seq !== requestSeq) return // 过期响应直接丢弃
      // 当前页被删空 / 导入后总数变少 -> 回退页码（由视图同步 URL）
      if (data.totalPages > 1 && (query.value.page ?? 1) > data.totalPages) {
        urlSync?.({ page: data.totalPages })
        return
      }
      if (data.total === 0 && (query.value.page ?? 1) > 1) {
        urlSync?.({ page: undefined })
        return
      }
      result.value = data
    } catch (err) {
      if (seq !== requestSeq) return
      error.value = toApiError(err)
      ui.notify('error', `加载任务列表失败: ${error.value.message}`)
    } finally {
      if (seq === requestSeq) loading.value = false
    }
  }

  async function forceRefresh(): Promise<void> {
    await doFetch()
  }

  function toggleSelected(id: string): void {
    const next = new Set(selectedIds.value)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    selectedIds.value = next
  }

  function selectPageItems(items: Task[]): void {
    const next = new Set(selectedIds.value)
    for (const item of items) next.add(item.id)
    selectedIds.value = next
  }

  function clearSelection(): void {
    selectedIds.value = new Set()
  }

  async function deleteOne(id: string): Promise<void> {
    await api.deleteTask(id)
    selectedIds.value = new Set([...selectedIds.value].filter((x) => x !== id))
    await fetchList()
  }

  async function batchDelete(ids: string[]): Promise<boolean> {
    if (ids.length === 0) return false
    try {
      const { deleted } = await api.batchDeleteTasks({ ids })
      clearSelection()
      ui.notify('success', `已删除 ${deleted} 个任务`)
      await fetchList()
      return true
    } catch (err) {
      ui.notify('error', `批量删除失败: ${toApiError(err).message}`)
      return false
    }
  }

  async function batchUpdate(patch: { status?: TaskStatus; priority?: TaskPriority }): Promise<boolean> {
    const ids = [...selectedIds.value]
    if (ids.length === 0) return false
    try {
      const { updated } = await api.batchUpdateTasks({ ids, ...patch })
      clearSelection()
      ui.notify('success', `已更新 ${updated} 个任务`)
      await fetchList()
      return true
    } catch (err) {
      ui.notify('error', `批量修改失败: ${toApiError(err).message}`)
      return false
    }
  }

  // ---- SSE 事件 ----

  function onTaskCreated(): void {
    if ((query.value.page ?? 1) === 1) void fetchList(300)
  }

  function onTaskUpdated(task: Task): void {
    const current = result.value
    if (current === null) return
    const index = current.items.findIndex((item) => item.id === task.id)
    if (index === -1) {
      void fetchList(300)
      return
    }
    const items = [...current.items]
    items[index] = task
    result.value = { ...current, items }
  }

  function onTaskDeleted(task: Task): void {
    const current = result.value
    selectedIds.value = new Set([...selectedIds.value].filter((x) => x !== task.id))
    if (current === null) {
      void fetchList(300)
      return
    }
    const index = current.items.findIndex((item) => item.id === task.id)
    if (index === -1) {
      void fetchList(300)
      return
    }
    const items = current.items.filter((item) => item.id !== task.id)
    const total = Math.max(0, current.total - 1)
    const totalPages = Math.max(1, Math.ceil(total / current.pageSize))
    result.value = { ...current, items, total, totalPages }
    void fetchList(200)
  }

  return {
    query,
    result,
    loading,
    error,
    selectedIds,
    selectedCount,
    allCurrentPageSelected,
    registerUrlSync,
    syncFromQuery,
    fetchList,
    forceRefresh,
    toggleSelected,
    selectPageItems,
    clearSelection,
    deleteOne,
    batchDelete,
    batchUpdate,
    onTaskCreated,
    onTaskUpdated,
    onTaskDeleted,
  }
})
