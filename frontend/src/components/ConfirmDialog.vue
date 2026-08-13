<script setup lang="ts">
import { onMounted, onUnmounted, watch } from 'vue'

const props = withDefaults(
  defineProps<{
    open: boolean
    title: string
    message: string
    confirmText?: string
    cancelText?: string
    busy?: boolean
  }>(),
  {
    confirmText: '确认',
    cancelText: '取消',
    busy: false,
  },
)

const emit = defineEmits<{
  (e: 'confirm'): void
  (e: 'cancel'): void
}>()

function onKeydown(event: KeyboardEvent): void {
  if (!props.open) return
  if (event.key === 'Escape') {
    event.preventDefault()
    if (!props.busy) emit('cancel')
  }
}

watch(
  () => props.open,
  (open) => {
    if (open) {
      window.addEventListener('keydown', onKeydown)
    } else {
      window.removeEventListener('keydown', onKeydown)
    }
  },
)

onMounted(() => {
  if (props.open) window.addEventListener('keydown', onKeydown)
})

onUnmounted(() => {
  window.removeEventListener('keydown', onKeydown)
})
</script>

<template>
  <Teleport to="body">
    <div v-if="open" class="modal-backdrop" @click.self="!busy && emit('cancel')">
      <div class="modal modal-sm" role="alertdialog" aria-modal="true" :aria-label="title">
        <header>
          <span>{{ title }}</span>
          <button type="button" class="icon-btn" :disabled="busy" aria-label="关闭" @click="emit('cancel')">
            ×
          </button>
        </header>
        <div class="modal-body">
          <p>{{ message }}</p>
        </div>
        <footer>
          <button type="button" class="btn" data-test="confirm-cancel" :disabled="busy" @click="emit('cancel')">
            {{ cancelText }}
          </button>
          <button
            type="button"
            class="btn btn-danger"
            data-test="confirm-yes"
            :disabled="busy"
            @click="emit('confirm')"
          >
            {{ busy ? '处理中…' : confirmText }}
          </button>
        </footer>
      </div>
    </div>
  </Teleport>
</template>
