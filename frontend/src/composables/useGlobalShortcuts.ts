// 全局快捷键：/ 聚焦搜索、n 新建任务、Esc 关闭弹窗
// 输入框内（INPUT/TEXTAREA/SELECT/contentEditable）不触发 / 与 n

import { onMounted, onUnmounted } from 'vue'
import { hasModifierKeys, isTypingTarget } from '../utils/keyboard'
import { useUiStore } from '../stores/ui'

export function useGlobalShortcuts(): void {
  const ui = useUiStore()

  function onKeydown(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      if (ui.createTaskOpen) {
        ui.closeCreateTask()
        return
      }
    }
    if (hasModifierKeys(event)) return
    if (isTypingTarget(event.target)) return

    if (event.key === '/') {
      event.preventDefault()
      ui.requestSearchFocus()
    } else if (event.key === 'n' || event.key === 'N') {
      event.preventDefault()
      if (!ui.createTaskOpen) ui.openCreateTask()
    }
  }

  onMounted(() => window.addEventListener('keydown', onKeydown))
  onUnmounted(() => window.removeEventListener('keydown', onKeydown))
}
