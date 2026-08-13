<script setup lang="ts">
import { onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { formatDateTime } from '@devtask/shared'
import { useLiveTasks } from '../composables/useLiveTasks'
import { useStatsStore } from '../stores/stats'
import StatusBadge from '../components/StatusBadge.vue'
import PriorityBadge from '../components/PriorityBadge.vue'

useLiveTasks()
const router = useRouter()
const stats = useStatsStore()

onMounted(() => {
  if (stats.data === null) void stats.fetchStats()
})

const cards = [
  { key: 'total', label: '总任务数', value: () => stats.data?.total ?? '–' },
  { key: 'todo', label: '待办', value: () => stats.data?.byStatus.todo ?? '–' },
  { key: 'in-progress', label: '进行中', value: () => stats.data?.byStatus['in-progress'] ?? '–' },
  { key: 'done', label: '已完成', value: () => stats.data?.byStatus.done ?? '–' },
  { key: 'high', label: '高优先级', value: () => stats.data?.highPriority ?? '–' },
  { key: 'overdue', label: '已逾期', value: () => stats.data?.overdue ?? '–' },
  { key: 'today', label: '今日完成', value: () => stats.data?.completedToday ?? '–' },
]

function openDetail(id: string): void {
  void router.push(`/tasks/${id}`)
}
</script>

<template>
  <section class="page">
    <div class="page-header">
      <h1>仪表盘</h1>
      <div class="header-actions">
        <button type="button" class="btn btn-sm" :disabled="stats.loading" @click="stats.fetchStats()">
          {{ stats.loading ? '刷新中…' : '刷新统计' }}
        </button>
      </div>
    </div>

    <div v-if="stats.error" class="error-box">
      <span>统计加载失败: {{ stats.error.message }}</span>
      <button type="button" class="btn btn-sm" @click="stats.fetchStats()">重试</button>
    </div>

    <div class="stats-grid">
      <div
        v-for="card in cards"
        :key="card.key"
        class="stat-card"
        :data-test="`stat-${card.key}`"
      >
        <div class="stat-label">{{ card.label }}</div>
        <div class="stat-value">{{ card.value() }}</div>
      </div>
    </div>

    <div class="card">
      <h2 style="margin-bottom: 10px">最近修改的任务</h2>
      <div v-if="stats.data && stats.data.recentTasks.length > 0">
        <div v-for="task in stats.data.recentTasks" :key="task.id" class="task-row" data-test="recent-row">
          <div class="row-check" />
          <div class="task-title">
            <a :href="`/tasks/${task.id}`" @click.prevent="openDetail(task.id)">{{ task.title }}</a>
          </div>
          <div><StatusBadge :status="task.status" /></div>
          <div><PriorityBadge :priority="task.priority" /></div>
          <div class="task-tags">
            <span v-for="tag in task.tags" :key="tag" class="tag">{{ tag }}</span>
          </div>
          <div>{{ task.assignee ?? '未分配' }}</div>
          <div />
          <div class="muted">{{ formatDateTime(task.updatedAt) }}</div>
          <div />
        </div>
      </div>
      <div v-else class="empty-state">暂无任务</div>
    </div>
  </section>
</template>
