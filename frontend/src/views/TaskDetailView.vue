<script setup lang="ts">
import { computed, onMounted, onUnmounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import {
  PRIORITY_LABELS,
  STATUS_LABELS,
  TASK_PRIORITIES,
  TASK_STATUSES,
  formatDateTime,
  validateUpdateTaskInput,
  type Task,
  type TaskPriority,
  type TaskStatus,
  type UpdateTaskInput,
} from '@devtask/shared'
import { deleteTask, getTask, updateTask } from '../api/tasks'
import { taskEventStream } from '../api/events'
import { toApiError } from '../api/client'
import { useLiveTasks } from '../composables/useLiveTasks'
import { useMetaStore } from '../stores/meta'
import { useUiStore } from '../stores/ui'
import { isSubmitShortcut } from '../utils/keyboard'
import ConfirmDialog from '../components/ConfirmDialog.vue'
import StatusBadge from '../components/StatusBadge.vue'
import TagEditor from '../components/TagEditor.vue'

const props = defineProps<{
  id: string
}>()

useLiveTasks()
const router = useRouter()
const ui = useUiStore()
const meta = useMetaStore()

const task = ref<Task | null>(null)
const loading = ref(true)
const loadError = ref<string | null>(null)
const saving = ref(false)
const saveError = ref<string | null>(null)
const fieldErrors = ref<Record<string, string>>({})
const version = ref(1)
const confirmDeleteOpen = ref(false)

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

let savedSnapshot = ''

function formSnapshot(): string {
  return JSON.stringify(form)
}

const dirty = computed(() => formSnapshot() !== savedSnapshot)

function applyToForm(value: Task): void {
  form.title = value.title
  form.description = value.description
  form.status = value.status
  form.priority = value.priority
  form.tags = [...value.tags]
  form.assignee = value.assignee
  form.dueDate = value.dueDate ?? ''
  form.estimatedMinutesInput = value.estimatedMinutes === null ? '' : String(value.estimatedMinutes)
}

async function load(): Promise<void> {
  loading.value = true
  loadError.value = null
  try {
    const value = await getTask(props.id)
    task.value = value
    version.value = value.version
    applyToForm(value)
    savedSnapshot = formSnapshot()
  } catch (err) {
    const apiError = toApiError(err)
    loadError.value =
      apiError.code === 'TASK_NOT_FOUND' ? '任务不存在或已被删除' : `加载失败: ${apiError.message}`
  } finally {
    loading.value = false
  }
}

async function save(): Promise<void> {
  saveError.value = null
  fieldErrors.value = {}

  const minutesRaw =
    typeof form.estimatedMinutesInput === 'number'
      ? String(form.estimatedMinutesInput)
      : form.estimatedMinutesInput
  const input: UpdateTaskInput = {
    version: version.value,
    title: form.title,
    description: form.description,
    status: form.status,
    priority: form.priority,
    tags: form.tags,
    assignee: form.assignee,
    dueDate: form.dueDate === '' ? null : form.dueDate,
    estimatedMinutes: minutesRaw.trim() === '' ? null : Number(minutesRaw),
  }
  const validation = validateUpdateTaskInput(input)
  if (!validation.ok) {
    for (const issue of validation.issues) fieldErrors.value[issue.path] = issue.message
    return
  }

  saving.value = true
  try {
    const updated = await updateTask(props.id, validation.value)
    task.value = updated
    version.value = updated.version
    applyToForm(updated)
    savedSnapshot = formSnapshot()
    ui.notify('success', '任务已保存')
  } catch (err) {
    // 保存失败：保留用户当前输入
    const apiError = toApiError(err)
    saveError.value =
      apiError.code === 'VERSION_CONFLICT'
        ? '该任务已经被其他操作修改，请重新加载后再保存。'
        : `保存失败: ${apiError.message}`
  } finally {
    saving.value = false
  }
}

/** 冲突后重新加载（覆盖本地输入） */
async function reloadAfterConflict(): Promise<void> {
  saveError.value = null
  await load()
  ui.notify('info', '已重新加载任务数据')
}

async function confirmDelete(): Promise<void> {
  confirmDeleteOpen.value = false
  try {
    await deleteTask(props.id)
    ui.notify('success', '任务已删除')
    await router.push('/tasks')
  } catch (err) {
    ui.notify('error', `删除失败: ${toApiError(err).message}`)
  }
}

function onKeydown(event: KeyboardEvent): void {
  if (confirmDeleteOpen.value) return
  if (isSubmitShortcut(event)) {
    event.preventDefault()
    void save()
  }
}

// 其他端修改了当前任务：未编辑时自动刷新表单，编辑中则提示保留
const offUpdated = taskEventStream.on('task.updated', (event) => {
  if (event.type !== 'task.updated' || event.task.id !== props.id) return
  if (!dirty.value) {
    version.value = event.task.version
    applyToForm(event.task)
    savedSnapshot = formSnapshot()
  } else {
    ui.notify('info', '该任务在别处被更新，当前表单保留你的修改；保存前请留意版本冲突')
  }
})

onMounted(() => {
  window.addEventListener('keydown', onKeydown)
  if (!meta.loaded) void meta.load()
  void load()
})

onUnmounted(() => {
  window.removeEventListener('keydown', onKeydown)
  offUpdated()
})
</script>

<template>
  <section class="page">
    <div class="detail-header">
      <RouterLink to="/tasks">← 返回列表</RouterLink>
      <h1 style="font-size: 18px">任务详情</h1>
      <StatusBadge v-if="task" :status="task.status" />
      <span v-if="dirty" class="muted" style="font-size: 12px">（有未保存的修改）</span>
    </div>

    <div v-if="loading" class="card">加载中…</div>

    <div v-else-if="loadError" class="error-box">
      <span>{{ loadError }}</span>
      <button type="button" class="btn btn-sm" @click="load">重试</button>
    </div>

    <div v-else-if="task" class="card section-gap">
      <div class="detail-meta">
        <span>创建时间: {{ formatDateTime(task.createdAt) }}</span>
        <span>更新时间: {{ formatDateTime(task.updatedAt) }}</span>
        <span v-if="task.completedAt !== null">完成时间: {{ formatDateTime(task.completedAt) }}</span>
        <span>版本: v{{ version }}</span>
      </div>

      <label class="field">
        <span>标题 *</span>
        <input v-model="form.title" type="text" maxlength="200" data-test="detail-title" />
        <p v-if="fieldErrors.title" class="field-error">{{ fieldErrors.title }}</p>
      </label>

      <label class="field">
        <span>描述</span>
        <textarea v-model="form.description" data-test="detail-description" />
        <p v-if="fieldErrors.description" class="field-error">{{ fieldErrors.description }}</p>
      </label>

      <div class="form-grid">
        <label class="field">
          <span>状态</span>
          <select v-model="form.status" data-test="detail-status">
            <option v-for="status in TASK_STATUSES" :key="status" :value="status">
              {{ STATUS_LABELS[status] }}
            </option>
          </select>
          <p v-if="fieldErrors.status" class="field-error">{{ fieldErrors.status }}</p>
        </label>

        <label class="field">
          <span>优先级</span>
          <select v-model="form.priority" data-test="detail-priority">
            <option v-for="priority in TASK_PRIORITIES" :key="priority" :value="priority">
              {{ PRIORITY_LABELS[priority] }}
            </option>
          </select>
          <p v-if="fieldErrors.priority" class="field-error">{{ fieldErrors.priority }}</p>
        </label>

        <label class="field">
          <span>负责人</span>
          <select v-model="form.assignee" data-test="detail-assignee">
            <option :value="null">未分配</option>
            <option v-for="name in meta.assignees" :key="name" :value="name">
              {{ name }}
            </option>
          </select>
          <p v-if="fieldErrors.assignee" class="field-error">{{ fieldErrors.assignee }}</p>
        </label>

        <label class="field">
          <span>截止日期</span>
          <input v-model="form.dueDate" type="date" data-test="detail-due" />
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
            data-test="detail-estimated"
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

      <div v-if="saveError" class="error-box">
        <span>{{ saveError }}</span>
        <span style="display: inline-flex; gap: 8px">
          <button
            v-if="saveError.includes('已经被其他操作修改')"
            type="button"
            class="btn btn-sm"
            data-test="detail-reload"
            @click="reloadAfterConflict"
          >
            重新加载
          </button>
        </span>
      </div>

      <div class="form-footer">
        <button
          type="button"
          class="btn btn-primary"
          data-test="detail-save"
          :disabled="saving || !dirty"
          @click="save"
        >
          {{ saving ? '保存中…' : '保存' }}
        </button>
        <button type="button" class="btn btn-danger" data-test="detail-delete" @click="confirmDeleteOpen = true">
          删除任务
        </button>
        <span class="muted" style="font-size: 12px">Ctrl/Cmd + Enter 保存</span>
      </div>
    </div>

    <ConfirmDialog
      :open="confirmDeleteOpen"
      title="删除任务"
      :message="`确定删除任务「${task?.title ?? ''}」吗？此操作不可撤销。`"
      confirm-text="删除"
      @confirm="confirmDelete"
      @cancel="confirmDeleteOpen = false"
    />
  </section>
</template>
