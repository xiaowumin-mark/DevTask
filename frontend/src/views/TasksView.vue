<script setup lang="ts">
import { ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import type { Task, TaskPriority, TaskQuery, TaskStatus } from '@devtask/shared'
import BulkActionBar from '../components/BulkActionBar.vue'
import ConfirmDialog from '../components/ConfirmDialog.vue'
import PaginationBar from '../components/PaginationBar.vue'
import TaskFiltersBar from '../components/TaskFiltersBar.vue'
import TaskTable from '../components/TaskTable.vue'
import { useLiveTasks } from '../composables/useLiveTasks'
import { toApiError } from '../api/client'
import { useTasksStore } from '../stores/tasks'
import { useUiStore } from '../stores/ui'
import { mergeQuery, parseTaskQuery, serializeTaskQuery } from '../utils/query'

useLiveTasks()
const route = useRoute()
const router = useRouter()
const tasks = useTasksStore()
const ui = useUiStore()

// 单一数据流：URL <-> store
watch(
  () => route.query,
  (query, oldQuery) => {
    const parsed = parseTaskQuery(query)
    const debounceMs = parsed.search !== parseTaskQuery(oldQuery ?? {}).search ? 300 : 0
    tasks.syncFromQuery(parsed, debounceMs)
  },
  { immediate: true },
)

// store 需要回退页码（删除当前页最后一条）时同步 URL
tasks.registerUrlSync((patch) => {
  void router.replace({ query: serializeTaskQuery(mergeQuery(tasks.query, patch, false)) })
})

function updateQuery(patch: Partial<TaskQuery>, options: { resetPage?: boolean } = {}): void {
  const next = mergeQuery(tasks.query, patch, options.resetPage ?? true)
  void router.replace({ query: serializeTaskQuery(next) }).catch(() => undefined)
}

function resetFilters(): void {
  void router.replace({ query: {} }).catch(() => undefined)
}

// 单条删除确认
const confirmDeleteOpen = ref(false)
const pendingDeleteTask = ref<Task | null>(null)

function askDelete(task: Task): void {
  pendingDeleteTask.value = task
  confirmDeleteOpen.value = true
}

async function confirmDelete(): Promise<void> {
  const task = pendingDeleteTask.value
  confirmDeleteOpen.value = false
  if (task === null) return
  try {
    await tasks.deleteOne(task.id)
    ui.notify('success', `任务「${task.title}」已删除`)
  } catch (err) {
    ui.notify('error', `删除失败: ${toApiError(err).message}`)
  } finally {
    pendingDeleteTask.value = null
  }
}

// 批量删除确认
const confirmBatchDeleteOpen = ref(false)

async function confirmBatchDelete(): Promise<void> {
  confirmBatchDeleteOpen.value = false
  await tasks.batchDelete([...tasks.selectedIds])
}

function togglePageSelection(): void {
  const items = tasks.result?.items ?? []
  if (items.length === 0) return
  if (tasks.allCurrentPageSelected) {
    // 取消全选本页：从选中集合中移除本页所有 id
    const next = new Set(tasks.selectedIds)
    for (const item of items) next.delete(item.id)
    tasks.selectedIds = next
  } else {
    tasks.selectPageItems(items)
  }
}

async function onBatchStatus(status: TaskStatus): Promise<void> {
  await tasks.batchUpdate({ status })
}

async function onBatchPriority(priority: TaskPriority): Promise<void> {
  await tasks.batchUpdate({ priority })
}

const page = () => tasks.result?.page ?? (tasks.query.page ?? 1)
</script>

<template>
  <section class="page">
    <div class="page-header">
      <h1>任务列表</h1>
      <div class="header-actions">
        <button type="button" class="btn btn-primary btn-sm" data-test="create-task-btn" @click="ui.openCreateTask()">
          + 新建任务（N）
        </button>
        <button type="button" class="btn btn-sm" @click="tasks.fetchList()">刷新</button>
      </div>
    </div>

    <TaskFiltersBar :query="tasks.query" @update="updateQuery($event)" @reset="resetFilters" />

    <BulkActionBar
      v-if="tasks.selectedCount > 0"
      :selected-count="tasks.selectedCount"
      :all-selected="tasks.allCurrentPageSelected"
      @toggle-page="togglePageSelection"
      @clear="tasks.clearSelection()"
      @update-status="onBatchStatus"
      @update-priority="onBatchPriority"
      @delete="confirmBatchDeleteOpen = true"
    />

    <div class="list-meta">
      <span v-if="tasks.loading" data-test="list-loading">加载中…</span>
      <span v-else data-test="list-total">共 {{ tasks.result?.total ?? 0 }} 条</span>
    </div>

    <div v-if="tasks.error" class="error-box">
      <span>列表加载失败: {{ tasks.error.message }}</span>
      <button type="button" class="btn btn-sm" @click="tasks.fetchList()">重试</button>
    </div>

    <TaskTable
      :tasks="tasks.result?.items ?? []"
      :selected="tasks.selectedIds"
      :all-selected="tasks.allCurrentPageSelected"
      @toggle="tasks.toggleSelected($event)"
      @toggle-page="togglePageSelection"
      @delete="askDelete"
    />

    <PaginationBar
      :page="page()"
      :page-size="tasks.query.pageSize ?? 20"
      :total="tasks.result?.total ?? 0"
      :total-pages="tasks.result?.totalPages ?? 1"
      @update="updateQuery($event, { resetPage: false })"
    />

    <ConfirmDialog
      :open="confirmDeleteOpen"
      title="删除任务"
      :message="`确定删除任务「${pendingDeleteTask?.title ?? ''}」吗？此操作不可撤销。`"
      confirm-text="删除"
      @confirm="confirmDelete"
      @cancel="confirmDeleteOpen = false"
    />

    <ConfirmDialog
      :open="confirmBatchDeleteOpen"
      title="批量删除任务"
      :message="`确定删除选中的 ${tasks.selectedCount} 个任务吗？此操作不可撤销。`"
      confirm-text="删除"
      @confirm="confirmBatchDelete"
      @cancel="confirmBatchDeleteOpen = false"
    />
  </section>
</template>
