// 种子数据生成：固定随机种子保证可复现

import type { Task, TaskPriority, TaskStatus } from '@devtask/shared'
import { toDateOnly } from '@devtask/shared'

/** mulberry32 伪随机数生成器（可复现） */
export function mulberry32(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const VERBS = [
  '修复', '实现', '重构', '优化', '编写', '设计', '调查', '升级', '集成', '迁移',
  '调试', '测试', '部署', '清理', '审查', '添加', '移除', '更新', '拆分', '合并',
  '补充', '排查', '评估', '调整', '统一',
]

const NOUNS = [
  '登录流程的竞态问题', '任务列表的分页组件', '看板拖拽的乐观更新', 'API 的错误处理中间件',
  'SSE 断线重连逻辑', '导入导出的数据校验', '搜索框的防抖逻辑', 'Dashboard 统计接口',
  '批量操作的确认弹窗', '本地 JSON 存储的写入队列', '表单的键盘快捷键', '移动端响应式布局',
  '权限校验模块', '日志采集系统', '缓存失效策略', '定时任务调度器', '性能监控面板',
  '数据迁移脚本', '代码审查清单', '发布流水线', '用户引导流程', '暗色主题',
  '国际化文案', '埋点上报模块', '限流熔断组件', '配置中心接入', '灰度发布开关',
  '数据库连接池', '消息队列消费者', '文件上传组件', '富文本编辑器',
]

const TAG_POOL = [
  'bug', 'feature', 'refactor', 'ui', 'api', 'docs', 'testing', 'performance',
  'security', 'devops', 'database', 'frontend', 'backend', 'urgent', 'tech-debt',
  'accessibility', 'auth', 'optimization',
]

const ASSIGNEE_POOL = ['张伟', '李娜', '王强', '刘洋', '陈静', '杨帆', '赵磊', '孙悦']

interface CuratedTask {
  title: string
  status: TaskStatus
  priority: TaskPriority
  tags: string[]
}

const CURATED: CuratedTask[] = [
  { title: '修复登录页 token 过期后跳转死循环的问题', status: 'in-progress', priority: 'critical', tags: ['bug', 'auth'] },
  { title: '实现任务列表的分页与排序', status: 'done', priority: 'high', tags: ['feature', 'api'] },
  { title: '编写 README 与 API 文档', status: 'todo', priority: 'medium', tags: ['docs'] },
  { title: '升级依赖并修复安全告警', status: 'todo', priority: 'high', tags: ['security', 'tech-debt'] },
  { title: '优化首屏加载速度', status: 'in-progress', priority: 'medium', tags: ['performance'] },
  { title: '修复看板拖拽后状态偶发不更新的问题', status: 'in-progress', priority: 'critical', tags: ['bug', 'frontend'] },
  { title: '为 API 增加请求速率限制', status: 'todo', priority: 'medium', tags: ['backend', 'security'] },
  { title: '重构导入导出模块的错误提示', status: 'done', priority: 'low', tags: ['refactor'] },
  { title: '补充单元测试覆盖率', status: 'todo', priority: 'medium', tags: ['testing'] },
  { title: '排查 SSE 连接偶发断开的原因', status: 'in-progress', priority: 'high', tags: ['bug', 'backend'] },
]

const DAY_MS = 86_400_000

export function generateSeedTasks(count: number, seed: number, now: Date = new Date()): Task[] {
  const rng = mulberry32(seed)
  const randInt = (min: number, max: number) => min + Math.floor(rng() * (max - min + 1))
  const pick = <T>(items: readonly T[]): T => items[Math.floor(rng() * items.length)] ?? items[0] as T
  const weightedPick = <T>(items: readonly [T, number][]): T => {
    const total = items.reduce((sum, [, weight]) => sum + weight, 0)
    let roll = rng() * total
    for (const [value, weight] of items) {
      roll -= weight
      if (roll <= 0) return value
    }
    return items[0]?.[0] as T
  }

  const tasks: Task[] = []
  for (let i = 0; i < count; i += 1) {
    const curated = CURATED[i]
    const created = new Date(now.getTime() - randInt(0, 120) * DAY_MS - randInt(0, 23 * 3_600_000))
    const updated = new Date(created.getTime() + randInt(0, Math.max(0, Math.floor((now.getTime() - created.getTime()) / 3_600_000))) * 3_600_000)
    const status: TaskStatus = weightedPick<TaskStatus>([
      ['todo', 40], ['in-progress', 35], ['done', 25],
    ])
    const priority: TaskPriority = weightedPick<TaskPriority>([
      ['low', 25], ['medium', 40], ['high', 25], ['critical', 10],
    ])
    const tagCount = randInt(1, 3)
    const tags: string[] = []
    while (tags.length < tagCount) {
      const tag = pick(TAG_POOL)
      if (!tags.includes(tag)) tags.push(tag)
    }
    const title = curated
      ? curated.title
      : `${pick(VERBS)}${pick(NOUNS)}${randInt(0, 4) === 0 ? `（#${randInt(100, 999)}）` : ''}`

    tasks.push({
      id: `seed-${String(i + 1).padStart(5, '0')}`,
      version: 1,
      title,
      description: curated ? '' : `任务描述：${title}。需要覆盖边界情况并补充测试。`,
      status: curated ? curated.status : status,
      priority: curated ? curated.priority : priority,
      tags: curated ? [...curated.tags] : tags,
      assignee: rng() < 0.25 ? null : pick(ASSIGNEE_POOL),
      createdAt: created.toISOString(),
      updatedAt: updated.toISOString(),
      dueDate: rng() < 0.5 ? null : toDateOnly(new Date(created.getTime() + randInt(1, 45) * DAY_MS)),
      estimatedMinutes: rng() < 0.5 ? null : randInt(1, 32) * 15,
      completedAt: (curated ? curated.status : status) === 'done' ? updated.toISOString() : null,
    })
  }
  return tasks
}
