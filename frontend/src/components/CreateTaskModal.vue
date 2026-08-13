<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, reactive, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import {
  PRIORITY_LABELS,
  STATUS_LABELS,
  TASK_PRIORITIES,
  TASK_STATUSES,
  validateCreateTaskInput,
  type CreateTaskInput,
  type TaskPriority,
  type TaskStatus,
} from '@devtask/shared'
import { createTask } from '../api/tasks'
import { toApiError } from '../api/client'
import { useMetaStore } from '../stores/meta'
import { useUiStore } from '../stores/ui'
import { isSubmitShortcut } from '../utils/keyboard'
import TagEditor from './TagEditor.vue'

const props = defineProps<{
  open: boolean
}>()

const emit = defineEmits<{
  (e: 'close'): void
}>()

const router = useRouter()
const ui = useUiStore()
const meta = useMetaStore()

const form = reactive({
  title: '',
  description: '',
  status: 'todo' as TaskStatus,
  priority: 'medium' as TaskPriority,
  tags: [] as string[],
  assignee: null as string | null,
  dueDate: '',
  // input[type=number] 的 v-model 可能回传 number，统一按字符串处理
  estimatedMinutesInput: '' as string | number,
})

const fieldErrors = ref<Record<string, string>>({})
const submitError = ref<string | null>(null)
const submitting = ref(false)
const titleInput = ref<HTMLInputElement | null>(null)

const estimatedMinutes = computed(() => {
  const raw =
    typeof form.estimatedMinutesInput === 'number'
      ? String(form.estimatedMinutesInput)
      : form.estimatedMinutesInput
  const trimmed = raw.trim()
  if (trimmed === '') return null
  return Number(trimmed)
})

function resetForm(): void {
  form.title = ''
  form.description = ''
  form.status = 'todo'
  form.priority = 'medium'
  form.tags = []
  form.assignee = null
  form.dueDate = ''
  form.estimatedMinutesInput = ''
  fieldErrors.value = {}
  submitError.value = null
}

watch(
  () => props.open,
  (open) => {
    if (open) {
      resetForm()
      if (!meta.loaded) void meta.load()
      void nextTick(() => titleInput.value?.focus())
    }
  },
)

async function submit(): Promise<void> {
  fieldErrors.value = {}
  submitError.value = null

  const input: CreateTaskInput = {
    title: form.title,
    description: form.description,
    status: form.status,
    priority: form.priority,
    tags: form.tags,
    assignee: form.assignee,
    dueDate: form.dueDate === '' ? null : form.dueDate,
    estimatedMinutes: estimatedMinutes.value,
  }
  const validation = validateCreateTaskInput(input)
  if (!validation.ok) {
    for (const issue of validation.issues) fieldErrors.value[issue.path] = issue.message
    return
  }

  submitting.value = true
  try {
    const task = await createTask(validation.value)
    ui.notify('success', `任务「${task.title}」已创建`)
    emit('close')
    await router.push(`/tasks/${task.id}`)
  } catch (err) {
    // 创建失败：保留用户输入，展示错误
    submitError.value = `创建失败: ${toApiError(err).message}`
  } finally {
    submitting.value = false
  }
}

function onKeydown(event: KeyboardEvent): void {
  if (!props.open) return
  if (event.key === 'Escape') {
    event.preventDefault()
    if (!submitting.value) emit('close')
  } else if (isSubmitShortcut(event)) {
    event.preventDefault()
    void submit()
  }
}

onMounted(() => {
  window.addEventListener('keydown', onKeydown)
})

onUnmounted(() => {
  window.removeEventListener('keydown', onKeydown)
})
</script>

<template>
  <Teleport to="body">
    <div v-if="open" class="modal-backdrop" @click.self="!submitting && emit('close')">
      <div class="modal" role="dialog" aria-modal="true" aria-label="新建任务">
        <header>
          <span>新建任务</span>
          <button type="button" class="icon-btn" :disabled="submitting" aria-label="关闭" @click="emit('close')">
            ×
          </button>
        </header>
        <form class="modal-body" @submit.prevent="submit">
          <div class="section-gap">
            <label class="field">
              <span>标题 *</span>
              <input
                ref="titleInput"
                v-model="form.title"
                type="text"
                maxlength="200"
                placeholder="任务标题（必填，最多 200 字符）"
                data-test="create-title"
              />
              <p v-if="fieldErrors.title" class="field-error">{{ fieldErrors.title }}</p>
            </label>

            <label class="field">
              <span>描述</span>
              <textarea
                v-model="form.description"
                placeholder="任务描述（可选）"
                data-test="create-description"
              />
              <p v-if="fieldErrors.description" class="field-error">{{ fieldErrors.description }}</p>
            </label>

            <div class="form-grid">
              <label class="field">
                <span>状态</span>
                <select v-model="form.status" data-test="create-status">
                  <option v-for="status in TASK_STATUSES" :key="status" :value="status">
                    {{ STATUS_LABELS[status] }}
                  </option>
                </select>
              </label>

              <label class="field">
                <span>优先级</span>
                <select v-model="form.priority" data-test="create-priority">
                  <option v-for="priority in TASK_PRIORITIES" :key="priority" :value="priority">
                    {{ PRIORITY_LABELS[priority] }}
                  </option>
                </select>
              </label>

              <label class="field">
                <span>负责人</span>
                <select v-model="form.assignee" data-test="create-assignee">
                  <option :value="null">未分配</option>
                  <option v-for="name in meta.assignees" :key="name" :value="name">
                    {{ name }}
                  </option>
                </select>
              </label>

              <label class="field">
                <span>截止日期</span>
                <input v-model="form.dueDate" type="date" data-test="create-due" />
                <p v-if="fieldErrors.dueDate" class="field-error">{{ fieldErrors.dueDate }}</p>
              </label>

              <label class="field">
                <span>预计耗时（分钟）</span>
                <input
                  v-model="form.estimatedMinutesInput"
                  type="number"
                  min="1"
                  step="1"
                  placeholder="留空表示未估算"
                  data-test="create-estimated"
                />
                <p v-if="fieldErrors.estimatedMinutes" class="field-error">
                  {{ fieldErrors.estimatedMinutes }}
                </p>
              </label>

              <div class="field span-2">
                <span>Tags</span>
                <TagEditor v-model="form.tags" />
                <p v-if="fieldErrors.tags" class="field-error">{{ fieldErrors.tags }}</p>
              </div>
            </div>

            <p v-if="submitError" class="error-box" style="margin-top: 4px">{{ submitError }}</p>
          </div>
        </form>
        <footer>
          <span class="muted" style="margin-right: auto; font-size: 12px">
            Ctrl/Cmd + Enter 提交 · Esc 关闭
          </span>
          <button type="button" class="btn" :disabled="submitting" @click="emit('close')">取消</button>
          <button
            type="button"
            class="btn btn-primary"
            data-test="create-submit"
            :disabled="submitting"
            @click="submit"
          >
            {{ submitting ? '创建中…' : '创建' }}
          </button>
        </footer>
      </div>
    </div>
  </Teleport>
</template>
