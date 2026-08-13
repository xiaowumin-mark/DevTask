<script setup lang="ts">
import { ref } from 'vue'

const props = defineProps<{
  modelValue: string[]
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', value: string[]): void
}>()

const draft = ref('')
const duplicateHint = ref('')

function addTag(raw: string): void {
  const tag = raw.trim()
  if (tag === '') return
  if (props.modelValue.some((item) => item.toLowerCase() === tag.toLowerCase())) {
    duplicateHint.value = `tag 重复: "${tag}"`
    return
  }
  duplicateHint.value = ''
  emit('update:modelValue', [...props.modelValue, tag])
  draft.value = ''
}

function onKeydown(event: KeyboardEvent): void {
  if (event.key === 'Enter' || event.key === ',') {
    event.preventDefault()
    addTag(draft.value)
  } else if (event.key === 'Backspace' && draft.value === '' && props.modelValue.length > 0) {
    emit('update:modelValue', props.modelValue.slice(0, -1))
  }
}

function removeTag(tag: string): void {
  duplicateHint.value = ''
  emit(
    'update:modelValue',
    props.modelValue.filter((item) => item !== tag),
  )
}
</script>

<template>
  <div class="tag-editor">
    <div class="tags">
      <span v-for="tag in modelValue" :key="tag" class="tag">
        <span>{{ tag }}</span>
        <button
          type="button"
          class="tag-remove"
          :aria-label="`移除 tag ${tag}`"
          @click="removeTag(tag)"
        >
          ×
        </button>
      </span>
      <input
        v-model="draft"
        class="tag-input"
        data-test="tag-input"
        placeholder="输入后按回车添加"
        @keydown="onKeydown"
      />
    </div>
    <p v-if="duplicateHint" class="field-error">{{ duplicateHint }}</p>
  </div>
</template>
