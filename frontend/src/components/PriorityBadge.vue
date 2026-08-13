<script setup lang="ts">
import { PRIORITY_LABELS, type TaskPriority } from '@devtask/shared'

defineProps<{
  priority: TaskPriority
}>()
</script>

<template>
  <span class="badge" :class="`badge-priority-${priority}`">
    {{ PRIORITY_LABELS[priority] }}
  </span>
</template>
