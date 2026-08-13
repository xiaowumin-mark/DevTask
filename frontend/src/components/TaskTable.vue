<script setup lang="ts">
import { isOverdue, formatDate, formatDateTime, type Task } from '@devtask/shared'
import { useRouter } from 'vue-router'
import StatusBadge from './StatusBadge.vue'
import PriorityBadge from './PriorityBadge.vue'

defineProps<{
  tasks: Task[]
  selected: Set<string>
  allSelected: boolean
}>()

const emit = defineEmits<{
  (e: 'toggle', id: string): void
  (e: 'toggle-page'): void
  (e: 'delete', task: Task): void
}>()

const router = useRouter()

function openDetail(id: string): void {
  void router.push(`/tasks/${id}`)
}

function overdue(task: Task): boolean {
  return isOverdue(task)
}
</script>

<template>
  <div class="task-table">
    <div class="task-row header">
      <div class="row-check">
        <input
          type="checkbox"
          :checked="allSelected"
          :aria-label="allSelected ? '取消全选本页' : '全选本页'"
          @change="emit('toggle-page')"
        />
      </div>
      <div>标题</div>
      <div>状态</div>
      <div>优先级</div>
      <div>Tags</div>
      <div>负责人</div>
      <div>截止日期</div>
      <div>更新时间</div>
      <div />
    </div>

    <template v-if="tasks.length > 0">
      <div v-for="task in tasks" :key="task.id" class="task-row" data-test="task-row">
        <div class="row-check">
          <input
            type="checkbox"
            :checked="selected.has(task.id)"
            :aria-label="`选择任务 ${task.title}`"
            @change="emit('toggle', task.id)"
          />
        </div>
        <div class="task-title">
          <a
            :href="`/tasks/${task.id}`"
            :title="task.title"
            @click.prevent="openDetail(task.id)"
          >
            {{ task.title }}
          </a>
        </div>
        <div class="row-status"><StatusBadge :status="task.status" /></div>
        <div class="row-priority"><PriorityBadge :priority="task.priority" /></div>
        <div class="task-tags row-tags">
          <span v-for="tag in task.tags" :key="tag" class="tag">{{ tag }}</span>
        </div>
        <div class="row-assignee">{{ task.assignee ?? '未分配' }}</div>
        <div class="row-due">
          <template v-if="task.dueDate !== null">
            <span :class="{ 'overdue-text': overdue(task) }">
              {{ formatDate(task.dueDate) }}
            </span>
            <span v-if="overdue(task)" class="badge badge-overdue">逾期</span>
          </template>
          <span v-else class="muted">—</span>
        </div>
        <div class="row-updated muted">{{ formatDateTime(task.updatedAt) }}</div>
        <div class="row-actions">
          <button
            type="button"
            class="btn btn-sm"
            data-test="row-delete"
            :aria-label="`删除任务 ${task.title}`"
            @click="emit('delete', task)"
          >
            删除
          </button>
        </div>

        <!-- 移动端信息行 -->
        <div class="row-meta">
          <span class="item"><StatusBadge :status="task.status" /></span>
          <span class="item"><PriorityBadge :priority="task.priority" /></span>
          <span v-if="task.dueDate !== null" class="item" :class="{ 'overdue-text': overdue(task) }">
            截止 {{ formatDate(task.dueDate) }}
          </span>
          <span class="item">负责人 {{ task.assignee ?? '未分配' }}</span>
          <span class="item">{{ formatDateTime(task.updatedAt) }}</span>
        </div>
      </div>
    </template>

    <div v-else class="empty-state" data-test="empty-state">
      没有符合条件的任务
    </div>
  </div>
</template>
