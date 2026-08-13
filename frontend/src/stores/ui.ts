// UI 状态：toast 通知、全局新建任务弹窗、搜索框聚焦信号

import { ref } from 'vue'
import { defineStore } from 'pinia'

export interface Toast {
  id: number
  type: 'success' | 'error' | 'info'
  message: string
}

const MAX_TOASTS = 5
const DEFAULT_TOAST_DURATION_MS = 4000

export const useUiStore = defineStore('ui', () => {
  const toasts = ref<Toast[]>([])
  const createTaskOpen = ref(false)
  /** 每次 +1 表示「聚焦任务列表搜索框」请求（供 / 快捷键使用） */
  const searchFocusTick = ref(0)

  let nextToastId = 1

  function notify(type: Toast['type'], message: string, durationMs = DEFAULT_TOAST_DURATION_MS): void {
    const id = nextToastId
    nextToastId += 1
    if (toasts.value.length >= MAX_TOASTS) toasts.value.shift()
    toasts.value.push({ id, type, message })
    if (durationMs > 0) {
      window.setTimeout(() => dismiss(id), durationMs)
    }
  }

  function dismiss(id: number): void {
    toasts.value = toasts.value.filter((toast) => toast.id !== id)
  }

  function openCreateTask(): void {
    createTaskOpen.value = true
  }

  function closeCreateTask(): void {
    createTaskOpen.value = false
  }

  function requestSearchFocus(): void {
    searchFocusTick.value += 1
  }

  return {
    toasts,
    createTaskOpen,
    searchFocusTick,
    notify,
    dismiss,
    openCreateTask,
    closeCreateTask,
    requestSearchFocus,
  }
})
