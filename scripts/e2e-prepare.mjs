// E2E 测试前的数据准备脚本：生成确定性的种子数据文件，
// 保证「筛选 + 分页」等用例在任何环境下都稳定可重复。
import fs from 'node:fs'
import path from 'node:path'

const root = path.resolve(import.meta.dirname, '..')
const dataDir = path.join(root, '.e2e-data')

fs.rmSync(dataDir, { recursive: true, force: true })
fs.mkdirSync(dataDir, { recursive: true })

const now = new Date()
const iso = (offsetDays) => new Date(now.getTime() + offsetDays * 86_400_000).toISOString()

const tasks = []
let n = 0
const push = (partial) => {
  n += 1
  tasks.push({
    id: `e2e-${String(n).padStart(4, '0')}`,
    version: 1,
    title: '',
    description: '',
    status: 'todo',
    priority: 'medium',
    tags: [],
    assignee: null,
    createdAt: iso(-30),
    updatedAt: iso(-1),
    dueDate: null,
    estimatedMinutes: null,
    completedAt: null,
    ...partial,
  })
}

// 25 条 in-progress + high：保证「筛选 + pageSize=10 + 第 2 页」必然存在
for (let i = 0; i < 25; i += 1) {
  push({ title: `E2E 筛选任务 ${i + 1}`, status: 'in-progress', priority: 'high', tags: ['e2e'] })
}
// 10 条待办：供看板拖拽用例使用
for (let i = 0; i < 10; i += 1) {
  push({ title: `E2E 待办任务 ${i + 1}`, status: 'todo', priority: 'medium' })
}
// 5 条已完成
for (let i = 0; i < 5; i += 1) {
  push({ title: `E2E 完成任务 ${i + 1}`, status: 'done', priority: 'low', completedAt: iso(-1) })
}

const dataFile = path.join(dataDir, 'tasks.json')
fs.writeFileSync(dataFile, JSON.stringify({ schemaVersion: 1, tasks }, null, 2))
console.log(`[e2e-prepare] 已生成 ${tasks.length} 条 E2E 种子数据 -> ${dataFile}`)
