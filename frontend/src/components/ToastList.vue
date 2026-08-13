<script setup lang="ts">
import { useUiStore } from '../stores/ui'

const ui = useUiStore()
</script>

<template>
  <Teleport to="body">
    <div class="toast-list" aria-live="polite">
      <TransitionGroup name="toast">
        <div
          v-for="toast in ui.toasts"
          :key="toast.id"
          class="toast"
          :class="`toast-${toast.type}`"
          role="status"
          data-test="toast"
        >
          <span>{{ toast.message }}</span>
          <button type="button" class="icon-btn" aria-label="关闭提示" @click="ui.dismiss(toast.id)">
            ×
          </button>
        </div>
      </TransitionGroup>
    </div>
  </Teleport>
</template>
