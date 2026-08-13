<script setup lang="ts">
import { onMounted } from 'vue'
import { STATUS_LABELS, TASK_STATUSES } from '@devtask/shared'
import KanbanColumn from '../components/KanbanColumn.vue'
import { useLiveTasks } from '../composables/useLiveTasks'
import { useKanbanStore } from '../stores/kanban'

useLiveTasks()
const kanban = useKanbanStore()

onMounted(() => {
  void kanban.load()
})
</script>

<template>
  <section class="page">
    <div class="page-header">
      <h1>看板</h1>
      <button type="button" class="btn btn-sm" :disabled="kanban.loading" @click="kanban.load()">
        {{ kanban.loading ? '刷新中…' : '刷新' }}
      </button>
    </div>
    <p class="muted" style="margin: 0">
      拖拽任务卡片到其他列即可修改状态（乐观更新，失败自动回滚）；小屏幕上可横向滚动。
    </p>

    <div v-if="kanban.error" class="error-box">
      <span>看板加载失败: {{ kanban.error.message }}</span>
      <button type="button" class="btn btn-sm" @click="kanban.load()">重试</button>
    </div>

    <div v-else class="kanban-board">
      <KanbanColumn
        v-for="status in TASK_STATUSES"
        :key="status"
        :status="status"
        :label="STATUS_LABELS[status]"
      />
    </div>
  </section>
</template>
