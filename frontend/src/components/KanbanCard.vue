<script setup lang="ts">
import { isOverdue, formatDate, type Task, type TaskStatus } from '@devtask/shared'
import { useRouter } from 'vue-router'
import { useKanbanStore } from '../stores/kanban'
import PriorityBadge from './PriorityBadge.vue'

const props = defineProps<{
  task: Task
  prevStatus: TaskStatus | null
  nextStatus: TaskStatus | null
}>()

const router = useRouter()
const kanban = useKanbanStore()

function onDragStart(event: DragEvent): void {
  if (event.dataTransfer !== null) {
    event.dataTransfer.setData('text/plain', props.task.id)
    event.dataTransfer.effectAllowed = 'move'
  }
}

function openDetail(): void {
  void router.push(`/tasks/${props.task.id}`)
}

function move(target: TaskStatus | null): void {
  if (target !== null) void kanban.moveCard(props.task.id, target)
}
</script>

<template>
  <div class="kanban-card" draggable="true" data-test="kanban-card" @dragstart="onDragStart">
    <div class="card-title">
      <a :href="`/tasks/${task.id}`" :title="task.title" @click.prevent="openDetail">
        {{ task.title }}
      </a>
    </div>
    <div class="card-meta">
      <PriorityBadge :priority="task.priority" />
      <span v-if="task.dueDate !== null" :class="{ 'overdue-text': isOverdue(task) }">
        {{ formatDate(task.dueDate) }}
      </span>
      <span v-if="task.assignee !== null">{{ task.assignee }}</span>
    </div>
    <div v-if="task.tags.length > 0" class="task-tags">
      <span v-for="tag in task.tags" :key="tag" class="tag">{{ tag }}</span>
    </div>
    <div class="card-actions">
      <button
        v-if="prevStatus !== null"
        type="button"
        class="btn btn-sm"
        :data-test="`move-to-${prevStatus}`"
        :aria-label="`移动到上一列`"
        @click="move(prevStatus)"
      >
        ←
      </button>
      <button
        v-if="nextStatus !== null"
        type="button"
        class="btn btn-sm"
        :data-test="`move-to-${nextStatus}`"
        :aria-label="`移动到下一列`"
        @click="move(nextStatus)"
      >
        →
      </button>
    </div>
  </div>
</template>
