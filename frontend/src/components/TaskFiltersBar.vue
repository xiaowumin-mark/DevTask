<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import {
  PRIORITY_LABELS,
  SORT_FIELD_LABELS,
  SORT_FIELDS,
  STATUS_LABELS,
  TASK_PRIORITIES,
  TASK_STATUSES,
  type SortField,
  type SortOrder,
  type TaskPriority,
  type TaskQuery,
  type TaskStatus,
} from '@devtask/shared'
import { useMetaStore } from '../stores/meta'
import { useUiStore } from '../stores/ui'

const props = defineProps<{
  query: TaskQuery
}>()

const emit = defineEmits<{
  (e: 'update', patch: Partial<TaskQuery>): void
  (e: 'reset'): void
}>()

const meta = useMetaStore()
const ui = useUiStore()
const searchInput = ref<HTMLInputElement | null>(null)

// / 快捷键：聚焦搜索框
watch(
  () => ui.searchFocusTick,
  () => {
    searchInput.value?.focus()
  },
)

function toStatus(value: string): TaskStatus | undefined {
  return (TASK_STATUSES as readonly string[]).includes(value) ? (value as TaskStatus) : undefined
}

function toPriority(value: string): TaskPriority | undefined {
  return (TASK_PRIORITIES as readonly string[]).includes(value) ? (value as TaskPriority) : undefined
}

function toSortField(value: string): SortField | undefined {
  return (SORT_FIELDS as readonly string[]).includes(value) ? (value as SortField) : undefined
}

const search = computed({
  get: () => props.query.search ?? '',
  set: (value: string) => emit('update', { search: value.trim() || undefined }),
})

const status = computed({
  get: () => props.query.status ?? '',
  set: (value: string) => emit('update', { status: toStatus(value) }),
})

const priority = computed({
  get: () => props.query.priority ?? '',
  set: (value: string) => emit('update', { priority: toPriority(value) }),
})

const tag = computed({
  get: () => props.query.tag ?? '',
  set: (value: string) => emit('update', { tag: value || undefined }),
})

const ALL_ASSIGNEES = '__all__'

const assignee = computed({
  get: () => props.query.assignee ?? ALL_ASSIGNEES,
  set: (value: string) => emit('update', { assignee: value === ALL_ASSIGNEES ? undefined : value }),
})

const overdueOnly = computed({
  get: () => props.query.overdue === true,
  set: (value: boolean) => emit('update', { overdue: value || undefined }),
})

const sortField = computed({
  get: () => props.query.sort ?? 'updatedAt',
  set: (value: string) => emit('update', { sort: toSortField(value) }),
})

const sortOrder = computed<SortOrder>(() => props.query.order ?? 'desc')

function toggleOrder(): void {
  emit('update', { order: sortOrder.value === 'asc' ? 'desc' : 'asc' })
}

const hasActiveFilters = computed(() => {
  const { search: s, status: st, priority: pr, tag: tg, assignee: asg, overdue } = props.query
  return Boolean(s || st || pr || tg || asg !== undefined || overdue !== undefined)
})

onMounted(() => {
  if (!meta.loaded) void meta.load()
})
</script>

<template>
  <div class="filter-bar">
    <label class="field grow">
      <span>搜索</span>
      <input
        ref="searchInput"
        v-model="search"
        type="search"
        placeholder="搜索标题 / 描述 / Tag / 负责人（/ 聚焦）"
        data-test="search-input"
      />
    </label>

    <label class="field">
      <span>状态</span>
      <select v-model="status" data-test="filter-status">
        <option value="">全部状态</option>
        <option v-for="item in TASK_STATUSES" :key="item" :value="item">
          {{ STATUS_LABELS[item] }}
        </option>
      </select>
    </label>

    <label class="field">
      <span>优先级</span>
      <select v-model="priority" data-test="filter-priority">
        <option value="">全部优先级</option>
        <option v-for="item in TASK_PRIORITIES" :key="item" :value="item">
          {{ PRIORITY_LABELS[item] }}
        </option>
      </select>
    </label>

    <label class="field">
      <span>Tag</span>
      <select v-model="tag" data-test="filter-tag">
        <option value="">全部 Tag</option>
        <option v-for="item in meta.tags" :key="item" :value="item">
          {{ item }}
        </option>
      </select>
    </label>

    <label class="field">
      <span>负责人</span>
      <select v-model="assignee" data-test="filter-assignee">
        <option value="__all__">全部负责人</option>
        <option value="">未分配</option>
        <option v-for="item in meta.assignees" :key="item" :value="item">
          {{ item }}
        </option>
      </select>
    </label>

    <div class="field">
      <span class="checkbox-line">
        <input v-model="overdueOnly" type="checkbox" data-test="filter-overdue" />
        <span>仅看逾期</span>
      </span>
    </div>

    <div class="field">
      <span>排序</span>
      <select v-model="sortField" data-test="sort-field">
        <option v-for="item in SORT_FIELDS" :key="item" :value="item">
          {{ SORT_FIELD_LABELS[item] }}
        </option>
      </select>
    </div>

    <div class="field">
      <span>方向</span>
      <button type="button" class="btn" data-test="sort-order" :title="sortOrder === 'asc' ? '升序' : '降序'" @click="toggleOrder">
        {{ sortOrder === 'asc' ? '↑ 升序' : '↓ 降序' }}
      </button>
    </div>

    <div class="field">
      <span>&nbsp;</span>
      <button
        type="button"
        class="btn"
        data-test="clear-filters"
        :disabled="!hasActiveFilters"
        @click="emit('reset')"
      >
        清除筛选
      </button>
    </div>
  </div>
</template>
