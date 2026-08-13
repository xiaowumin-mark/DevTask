<script setup lang="ts">
import { ref } from 'vue'
import { taskEventStream, type StreamStatus } from '../api/events'
import { downloadExport, importTasksFile } from '../api/import-export'
import { toApiError } from '../api/client'
import { useKanbanStore } from '../stores/kanban'
import { useMetaStore } from '../stores/meta'
import { useStatsStore } from '../stores/stats'
import { useTasksStore } from '../stores/tasks'
import { useUiStore } from '../stores/ui'
import ConfirmDialog from './ConfirmDialog.vue'

const ui = useUiStore()
const tasks = useTasksStore()
const stats = useStatsStore()
const kanban = useKanbanStore()
const meta = useMetaStore()

const fileInput = ref<HTMLInputElement | null>(null)
const importing = ref(false)
const confirmImportOpen = ref(false)
const pendingFile = ref<File | null>(null)

const STATUS_TEXT: Record<StreamStatus, string> = {
  idle: '实时未连接',
  connecting: '实时连接中…',
  connected: '实时已连接',
  reconnecting: '实时重连中…',
  closed: '实时已断开',
}

function pickFile(): void {
  fileInput.value?.click()
}

function onFileChange(event: Event): void {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (file === undefined) return
  pendingFile.value = file
  confirmImportOpen.value = true
}

async function doImport(): Promise<void> {
  const file = pendingFile.value
  if (file === null) return
  importing.value = true
  try {
    const result = await importTasksFile(file)
    ui.notify('success', `导入成功，共 ${result.imported} 条任务`)
    confirmImportOpen.value = false
    // SSE 会广播 tasks.imported；这里再主动刷新一次兜底
    await Promise.allSettled([tasks.forceRefresh(), stats.fetchStats(), kanban.load(), meta.load()])
  } catch (err) {
    ui.notify('error', `导入失败: ${toApiError(err).message}`)
  } finally {
    importing.value = false
    pendingFile.value = null
  }
}

async function doExport(): Promise<void> {
  try {
    await downloadExport()
    ui.notify('success', '导出完成，请查看浏览器下载')
  } catch (err) {
    ui.notify('error', `导出失败: ${toApiError(err).message}`)
  }
}

function reconnect(): void {
  taskEventStream.reconnect()
}
</script>

<template>
  <header class="app-header">
    <div class="inner">
      <RouterLink to="/" class="brand">DevTask</RouterLink>
      <nav class="main-nav">
        <RouterLink to="/">仪表盘</RouterLink>
        <RouterLink to="/tasks">任务列表</RouterLink>
        <RouterLink to="/kanban">看板</RouterLink>
      </nav>
      <div class="header-tools">
        <button
          type="button"
          class="conn-status"
          :class="taskEventStream.status.value"
          :title="STATUS_TEXT[taskEventStream.status.value]"
          @click="reconnect"
        >
          <span class="conn-dot" />{{ STATUS_TEXT[taskEventStream.status.value] }}
        </button>
        <button type="button" class="btn btn-sm" data-test="header-export" @click="doExport">
          导出 JSON
        </button>
        <button type="button" class="btn btn-sm" @click="pickFile">导入 JSON</button>
        <input
          ref="fileInput"
          type="file"
          accept="application/json,.json"
          class="hidden-input"
          style="display: none"
          data-test="import-file-input"
          @change="onFileChange"
        />
      </div>
    </div>
  </header>

  <ConfirmDialog
    :open="confirmImportOpen"
    title="导入确认"
    :message="`导入将「整体替换」当前全部数据，且不可撤销。确定继续吗？`"
    confirm-text="导入"
    :busy="importing"
    @confirm="doImport"
    @cancel="confirmImportOpen = false"
  />
</template>
