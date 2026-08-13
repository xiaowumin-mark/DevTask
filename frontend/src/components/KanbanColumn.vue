<script setup lang="ts">
import { computed, ref } from 'vue'
import { TASK_STATUSES, type TaskStatus } from '@devtask/shared'
import { useKanbanStore } from '../stores/kanban'
import KanbanCard from './KanbanCard.vue'

const props = defineProps<{
  status: TaskStatus
  label: string
}>()

const kanban = useKanbanStore()
const dragOver = ref(false)

const tasks = computed(() => kanban.columns[props.status])
const total = computed(() => kanban.totals[props.status])

function onDragOver(event: DragEvent): void {
  event.preventDefault()
  if (event.dataTransfer !== null) event.dataTransfer.dropEffect = 'move'
  dragOver.value = true
}

function onDragLeave(): void {
  dragOver.value = false
}

function onDrop(event: DragEvent): void {
  dragOver.value = false
  const id = event.dataTransfer?.getData('text/plain') ?? ''
  if (id !== '') void kanban.moveCard(id, props.status)
}

/** 相邻状态（用于卡片上的快捷移动按钮） */
const nextStatus = computed<TaskStatus | null>(() => {
  const index = (TASK_STATUSES as readonly TaskStatus[]).indexOf(props.status)
  const next = TASK_STATUSES[index + 1]
  return next ?? null
})

const prevStatus = computed<TaskStatus | null>(() => {
  const index = (TASK_STATUSES as readonly TaskStatus[]).indexOf(props.status)
  const prev = TASK_STATUSES[index - 1]
  return prev ?? null
})
</script>

<template>
  <div
    class="kanban-column"
    :class="{ 'drag-over': dragOver }"
    :data-test="`kanban-column-${status}`"
    @dragover="onDragOver"
    @dragleave="onDragLeave"
    @drop="onDrop"
  >
    <div class="column-header">
      <span>{{ label }}</span>
      <span class="count">{{ total }} 条<template v-if="tasks.length < total">（仅显示前 {{ tasks.length }} 条）</template></span>
    </div>
    <div class="column-body">
      <KanbanCard
        v-for="task in tasks"
        :key="task.id"
        :task="task"
        :prev-status="prevStatus"
        :next-status="nextStatus"
      />
      <div v-if="tasks.length === 0" class="kanban-empty">暂无任务，可拖拽到这里</div>
    </div>
  </div>
</template>
