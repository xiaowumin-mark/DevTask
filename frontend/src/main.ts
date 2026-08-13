import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import { router } from './router'
import './styles/base.css'

const app = createApp(App)
app.use(createPinia())
app.use(router)

// 全局兜底：任何未捕获错误只记录日志，不允许击穿整个页面
app.config.errorHandler = (err, _instance, info) => {
  console.error('[vue error]', info, err)
}
window.addEventListener('unhandledrejection', (event) => {
  console.error('[unhandledrejection]', event.reason)
})

app.mount('#app')
