<script setup lang="ts">
import { ref } from 'vue'
import {
  PRIORITY_LABELS,
  STATUS_LABELS,
  TASK_PRIORITIES,
  TASK_STATUSES,
  type TaskPriority,
  type TaskStatus,
} from '@devtask/shared'

defineProps<{
  selectedCount: number
  allSelected: boolean
}>()

const emit = defineEmits<{
  (e: 'toggle-page'): void
  (e: 'clear'): void
  (e: 'update-status', status: TaskStatus): void
  (e: 'update-priority', priority: TaskPriority): void
  (e: 'delete'): void
}>()

const statusSelect = ref('')
const prioritySelect = ref('')

function onStatusChange(event: Event): void {
  const value = (event.target as HTMLSelectElement).value
  if (value !== '') emit('update-status', value as TaskStatus)
  statusSelect.value = ''
}

function onPriorityChange(event: Event): void {
  const value = (event.target as HTMLSelectElement).value
  if (value !== '') emit('update-priority', value as TaskPriority)
  prioritySelect.value = ''
}
</script>

<template>
  <div class="bulk-bar">
    <span class="bulk-count">已选择 {{ selectedCount }} 个任务</span>
    <button type="button" class="btn btn-sm" data-test="bulk-toggle-page" @click="emit('toggle-page')">
      {{ allSelected ? '取消全选本页' : '全选本页' }}
    </button>
    <button type="button" class="btn btn-sm" data-test="bulk-clear" @click="emit('clear')">
      清除选择
    </button>
    <select
      :value="statusSelect"
      class="bulk-select"
      data-test="bulk-status"
      aria-label="批量修改状态"
      @change="onStatusChange"
    >
      <option value="">批量修改状态…</option>
      <option v-for="status in TASK_STATUSES" :key="status" :value="status">
        {{ STATUS_LABELS[status] }}
      </option>
    </select>
    <select
      :value="prioritySelect"
      class="bulk-select"
      data-test="bulk-priority"
      aria-label="批量修改优先级"
      @change="onPriorityChange"
    >
      <option value="">批量修改优先级…</option>
      <option v-for="priority in TASK_PRIORITIES" :key="priority" :value="priority">
        {{ PRIORITY_LABELS[priority] }}
      </option>
    </select>
    <button type="button" class="btn btn-sm btn-danger" data-test="bulk-delete" @click="emit('delete')">
      批量删除
    </button>
  </div>
</template>
