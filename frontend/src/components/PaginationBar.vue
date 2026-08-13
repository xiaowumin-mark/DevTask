<script setup lang="ts">
import { computed } from 'vue'
import type { TaskQuery } from '@devtask/shared'

const props = defineProps<{
  page: number
  pageSize: number
  total: number
  totalPages: number
}>()

const emit = defineEmits<{
  (e: 'update', patch: Partial<TaskQuery>): void
}>()

const PAGE_SIZES = [10, 20, 50, 100]

type PageItem = number | 'ellipsis-left' | 'ellipsis-right'

const visiblePages = computed<PageItem[]>(() => {
  const current = props.page
  const total = props.totalPages
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1)
  const pages: PageItem[] = [1]
  const start = Math.max(2, current - 1)
  const end = Math.min(total - 1, current + 1)
  if (start > 2) pages.push('ellipsis-left')
  for (let p = start; p <= end; p += 1) pages.push(p)
  if (end < total - 1) pages.push('ellipsis-right')
  pages.push(total)
  return pages
})

function goTo(page: number): void {
  emit('update', { page })
}

function changePageSize(event: Event): void {
  const value = Number((event.target as HTMLSelectElement).value)
  if (Number.isInteger(value) && value > 0) emit('update', { pageSize: value, page: undefined })
}

const canPrev = computed(() => props.page > 1)
const canNext = computed(() => props.page < props.totalPages)
</script>

<template>
  <div class="pagination">
    <div class="pages">
      <button type="button" class="btn btn-sm" :disabled="!canPrev" @click="goTo(page - 1)">
        ← 上一页
      </button>
      <template v-for="item in visiblePages" :key="item">
        <span v-if="item === 'ellipsis-left' || item === 'ellipsis-right'" class="ellipsis">…</span>
        <button
          v-else
          type="button"
          class="btn btn-sm"
          :class="{ current: item === page }"
          :data-test="`page-btn-${item}`"
          @click="goTo(item)"
        >
          {{ item }}
        </button>
      </template>
      <button type="button" class="btn btn-sm" :disabled="!canNext" @click="goTo(page + 1)">
        下一页 →
      </button>
    </div>

    <div class="page-size-wrap">
      <span>共 {{ total }} 条</span>
      <select :value="pageSize" data-test="page-size" aria-label="每页条数" @change="changePageSize">
        <option v-for="size in PAGE_SIZES" :key="size" :value="size">
          {{ size }} 条/页
        </option>
      </select>
    </div>
  </div>
</template>
