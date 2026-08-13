<script setup lang="ts">
import { STATUS_LABELS, type TaskStatus } from '@devtask/shared'

defineProps<{
  status: TaskStatus
}>()
</script>

<template>
  <span class="badge" :class="`badge-status-${status}`" data-test="status-badge">
    {{ STATUS_LABELS[status] }}
  </span>
</template>
