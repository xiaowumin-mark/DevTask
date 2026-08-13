<script setup lang="ts">
import { RouterView } from 'vue-router'
import AppHeader from './components/AppHeader.vue'
import CreateTaskModal from './components/CreateTaskModal.vue'
import ToastList from './components/ToastList.vue'
import { useGlobalShortcuts } from './composables/useGlobalShortcuts'
import { useUiStore } from './stores/ui'

useGlobalShortcuts()
const ui = useUiStore()
</script>

<template>
  <div class="app-shell">
    <AppHeader />
    <main class="app-main">
      <RouterView />
    </main>
    <CreateTaskModal :open="ui.createTaskOpen" @close="ui.closeCreateTask()" />
    <ToastList />
  </div>
</template>
