import { ref } from 'vue'
import { defineStore } from 'pinia'
import { getAssignees, getTags } from '../api/meta'

export const useMetaStore = defineStore('meta', () => {
  const tags = ref<string[]>([])
  const assignees = ref<string[]>([])
  const loaded = ref(false)
  const loading = ref(false)
  let refreshTimer: ReturnType<typeof setTimeout> | null = null

  async function load(): Promise<void> {
    if (loading.value) return
    loading.value = true
    try {
      const [tagResponse, assigneeResponse] = await Promise.all([getTags(), getAssignees()])
      tags.value = tagResponse.tags
      assignees.value = assigneeResponse.assignees
      loaded.value = true
    } catch (err) {
      // 元数据加载失败不打断页面，稍后可重试
      console.error('[devtask] 加载 tags/assignees 失败:', err)
    } finally {
      loading.value = false
    }
  }

  function scheduleRefresh(ms = 800): void {
    if (refreshTimer !== null) clearTimeout(refreshTimer)
    refreshTimer = setTimeout(() => {
      refreshTimer = null
      void load()
    }, ms)
  }

  return { tags, assignees, loaded, load, scheduleRefresh }
})
