import { ref } from 'vue'
import { defineStore } from 'pinia'
import type { TaskStats } from '@devtask/shared'
import { getStats } from '../api/stats'
import { ApiError, toApiError } from '../api/client'

export const useStatsStore = defineStore('stats', () => {
  const data = ref<TaskStats | null>(null)
  const loading = ref(false)
  const error = ref<ApiError | null>(null)
  let refreshTimer: ReturnType<typeof setTimeout> | null = null

  async function fetchStats(): Promise<void> {
    loading.value = true
    try {
      data.value = await getStats()
      error.value = null
    } catch (err) {
      error.value = toApiError(err)
    } finally {
      loading.value = false
    }
  }

  /** SSE 事件后的轻量节流刷新 */
  function scheduleRefresh(ms = 400): void {
    if (refreshTimer !== null) clearTimeout(refreshTimer)
    refreshTimer = setTimeout(() => {
      refreshTimer = null
      void fetchStats()
    }, ms)
  }

  return { data, loading, error, fetchStats, scheduleRefresh }
})
