# DevTask —— 本地开发任务管理器

一个用于管理软件开发任务、Issue 与工作记录的全栈示例项目：
**Vue 3 + Vite 前端，Node.js (Express) 后端，本地 JSON 文件存储，前后端共享 TypeScript 类型**。
整个项目可以在本地独立运行，不依赖任何数据库服务或第三方 SaaS。


🤖 本次测试
Harness

DeepSeek Harness

Model

DeepSeek V4 Pro Max

测试类型

AI Agent 自主完成全栈工程项目

项目要求从零创建，并完成整个开发、测试、Debug 和验收流程。

AI 不仅需要生成代码，还需要自行：

创建项目结构
安装依赖
实现前端
实现 Node.js 后端
设计 API
实现数据持久化
编写测试
运行测试
根据测试结果定位 Bug
修改代码
重新运行测试
最终完成项目验收

因此，本项目的结果不仅反映模型的代码生成能力，也反映 Agent 在真实软件工程任务中的闭环能力。


## 目录

- [技术栈](#技术栈)
- [项目结构](#项目结构)
- [快速开始](#快速开始)
- [开发方法](#开发方法)
- [构建方法](#构建方法)
- [测试方法](#测试方法)
- [API 说明](#api-说明)
- [功能清单](#功能清单)
- [数据存储方式](#数据存储方式)
- [并发控制方案](#并发控制方案)
- [SSE 实现方式](#sse-实现方式)
- [导入导出](#导入导出)
- [性能设计](#性能设计)
- [已知限制](#已知限制)

## 技术栈

| 层 | 选型 | 理由 |
| --- | --- | --- |
| 前端框架 | Vue 3（`<script setup>` + TypeScript） | 组合式 API 类型推导完善，模板静态可分析 |
| 构建 | Vite 5 | 开发秒级启动，与 Vitest 共享配置生态 |
| 路由 | Vue Router 4 | 官方路由，URL 状态同步（本项目的核心需求） |
| 状态管理 | Pinia | Vue 官方推荐，模块化 store + devtools 支持；列表/看板/统计各司其职，不堆进全局大对象 |
| HTTP | `fetch` + 自封装 client | 零依赖；统一超时（AbortController）、错误码映射、竞态保护 |
| 后端 | Node.js + Express 4 | 中间件生态成熟，SSE 实现简单直接 |
| 类型共享 | `@devtask/shared` workspace 包（CJS + ESM 双构建） | 前后端共用数据模型、校验、筛选、排序、日期逻辑，避免双份实现漂移 |
| 校验 | 手写校验函数（shared） | 需要「错误带字段路径」「导入报错带数据序号」的精细控制，且前后端必须完全一致 |
| 单元/API 测试 | Vitest + supertest | 三个包统一框架；supertest 是 Express 集成测试事实标准 |
| E2E | Playwright | 跨浏览器、内置 webServer 管理、自动等待稳定 |
| 样式 | 原生 CSS | 需求是朴素清晰的界面，避免为视觉效果引入 UI 框架 |

## 项目结构

```text
/
├── package.json            # npm workspaces 根：dev/build/test/lint/test:e2e 脚本
├── playwright.config.ts    # E2E 配置（自动拉起后端 + 前端 dev server）
├── scripts/e2e-prepare.mjs # E2E 确定性种子数据
├── e2e/                    # Playwright 用例
├── shared/                 # 前后端共享包 @devtask/shared
│   ├── src/
│   │   ├── types.ts        # Task / TaskQuery / API 封套等类型
│   │   ├── constants.ts    # 长度、分页等约束常量
│   │   ├── validation.ts   # 创建/更新输入校验（前后端共用）
│   │   ├── filter.ts       # 列表筛选纯函数
│   │   ├── sort.ts         # 排序比较器（null 恒排最后、稳定排序）
│   │   ├── dates.ts        # 日期合法性 / 逾期 / 今日判断
│   │   ├── import.ts       # 导入 parse -> validate -> normalize
│   │   └── errors.ts       # 稳定错误码
│   └── tests/              # 单元测试
├── backend/
│   ├── src/
│   │   ├── config.ts       # 环境变量配置（PORT/DATA_FILE/DEV_FAIL_RATE…）
│   │   ├── app.ts          # 应用工厂（测试与启动共用）
│   │   ├── index.ts        # 启动入口（含优雅关闭）
│   │   ├── db/
│   │   │   ├── json-store.ts   # 写入队列 + 临时文件 + 原子 rename
│   │   │   ├── seed.ts         # 1000+ 种子任务（可复现随机）
│   │   │   └── repository.ts   # CRUD / 查询 / 批量 / 统计 / 导入导出
│   │   ├── routes/         # tasks / meta / import-export / events
│   │   ├── services/event-bus.ts # SSE 广播总线
│   │   ├── middleware/     # 错误处理、开发环境随机失败模拟
│   │   └── query.ts        # 查询参数严格解析
│   └── tests/              # API 测试（supertest）
└── frontend/
    ├── src/
    │   ├── api/            # fetch client、任务/统计/元数据/导入导出、SSE 客户端
    │   ├── stores/         # ui / tasks / stats / meta / kanban（Pinia）
    │   ├── composables/    # 全局快捷键、实时更新订阅
    │   ├── utils/          # URL query 序列化、防抖、键盘判断
    │   ├── views/          # Dashboard / 任务列表 / 详情 / 看板 / 404
    │   └── components/     # 筛选栏、表格、分页、批量操作、弹窗、看板列卡片…
    └── tests/              # 前端单元测试
```

## 快速开始

要求 Node.js >= 18.17（建议 20+）。

```bash
npm install
npm run dev
```

- 前端 dev server：http://localhost:5173 （`/api` 自动代理到后端）
- 后端 API：http://localhost:8787

首次启动会自动生成 **1200 条**随机种子任务（`backend/data/tasks.json`）。
之后每次启动复用该文件，不会重复生成。

## 开发方法

```bash
npm run dev        # 并行启动：shared 监听编译 + 后端 tsx watch + 前端 vite
npm run typecheck  # 三个包的 tsc / vue-tsc 全量类型检查
npm run lint       # ESLint（TS + Vue）
```

模拟后端随机失败（用于体验看板乐观更新回滚，见 [并发控制方案](#并发控制方案)）：

```bash
# Windows PowerShell
$env:DEV_FAIL_RATE = "0.4"; npm run dev
# macOS / Linux
DEV_FAIL_RATE=0.4 npm run dev
```

环境变量：

| 变量 | 默认值 | 说明 |
| --- | --- | --- |
| `PORT` | `8787` | 后端端口 |
| `DATA_FILE` | `backend/data/tasks.json` | 数据文件路径（测试/E2E 用它隔离数据） |
| `SEED_SIZE` | `1200` | 首次启动生成的种子任务数，0 表示不生成 |
| `SEED` | `20240601` | 种子随机种子（可复现） |
| `DEV_FAIL_RATE` | `0` | 0~1，写请求随机失败概率（仅开发用） |

## 构建方法

```bash
npm run build
# 顺序：shared(CJS+ESM) -> backend(tsc) -> frontend(vue-tsc + vite build)
```

生产模式单服务运行：后端会自动托管 `frontend/dist` 静态资源并做 SPA fallback：

```bash
npm run build
node backend/dist/index.js   # 打开 http://localhost:8787
```

## 测试方法

```bash
npm run test        # 单元测试（shared 73 + frontend 32）+ API 测试（backend 59）
npm run test:e2e    # Playwright E2E（自动准备数据并拉起前后端）
npx playwright install chromium   # 首次运行 E2E 前安装浏览器（或 npm run e2e:install）
```

覆盖范围：

- **单元测试**：Task 校验（标题/tags/日期/耗时…）、Filter、Sort（null 排序/稳定性）、日期与逾期判断、导入 normalize、API 客户端错误处理、SSE 断线重连逻辑、URL query 序列化、防抖、键盘判断。
- **API 测试**：CRUD、404/非法输入、分页、搜索、组合筛选、排序、批量操作、导入（含失败不破坏原数据、错误定位到第几条）、导出 round-trip、统计口径、随机失败模拟、SSE 事件总线。
- **E2E**：
  1. 打开应用 → 快捷键创建 → 搜索 → 修改状态 → **刷新后数据仍在** → 二次确认删除；
  2. 任务列表 → 设置筛选/排序/分页 → **刷新后 URL 状态仍在** → 前进/后退恢复；
  3. 看板拖拽卡片改状态 → **刷新后保持**；快捷按钮移动同样持久化。

## API 说明

统一响应格式（成功 / 失败），错误码稳定，前端只依赖 `code`：

```jsonc
{ "success": true, "data": {} }

{ "success": false, "error": { "code": "TASK_NOT_FOUND", "message": "任务不存在" } }
```

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/api/tasks` | 列表：`search/status/priority/tag/assignee/overdue/sort/order/page/pageSize` |
| GET | `/api/tasks/:id` | 单个任务 |
| POST | `/api/tasks` | 创建（后端生成 id、version=1） |
| PUT | `/api/tasks/:id` | 修改（必须携带旧 `version`，冲突返回 409） |
| DELETE | `/api/tasks/:id` | 删除 |
| POST | `/api/tasks/batch-delete` | `{ ids: string[] }` |
| POST | `/api/tasks/batch-update` | `{ ids, status?, priority? }` |
| GET | `/api/stats` | 总数/各状态/高优先级/逾期/今日完成/最近修改 |
| GET | `/api/tags` | 去重排序的 tag 列表 |
| GET | `/api/assignees` | 去重排序的负责人列表 |
| GET | `/api/export` | 下载全部任务 JSON 文件 |
| POST | `/api/import` | 整体替换导入（parse→validate→normalize→replace） |
| GET | `/api/events` | SSE 事件流：`task.created / task.updated / task.deleted / tasks.imported` |
| GET | `/api/health` | 健康检查 |

错误码：`VALIDATION_ERROR`、`INVALID_JSON`、`INVALID_IMPORT`、`TASK_NOT_FOUND`、`VERSION_CONFLICT`、`NOT_FOUND`、`INTERNAL_ERROR`、`SIMULATED_FAILURE`。

注意：`GET /api/export` 直接返回下载文件内容（带 `Content-Disposition`），不包统一封套；
`POST /api/import` 同时接受裸导出文件与 `{ success: true, data: {...} }` 包裹格式。

## 功能清单

- **Dashboard**：7 项统计（全部来自 `/api/stats`）+ 最近修改任务列表。
- **任务列表**：搜索（标题/描述/tag/负责人，300ms 防抖）、status/priority/tag/assignee/逾期多条件组合筛选、5 种字段升降序排序、服务端分页；**全部状态同步到 URL**（`/tasks?search=bug&status=in-progress&priority=high&page=2`），刷新/复制链接/前进后退均可恢复。
- **任务详情**：修改全部字段；保存失败保留用户输入并明确提示；409 冲突提示「重新加载」。
- **新建任务**：前端即时校验 + 后端强制校验（标题非空 ≤200、tags 不重复、estimatedMinutes 正整数、dueDate 合法日期）。
- **删除**：二次确认；删除当前页最后一条自动回退页码（store 回退 + URL 同步）；Dashboard 经 SSE 同步更新。
- **批量操作**：跨页多选、全选/取消全选本页、批量删除、批量修改状态/优先级、空选择防护。
- **Kanban**：原生 HTML5 拖拽（无额外依赖），移动即调 API；**乐观更新**：UI 先变 → 失败自动回滚 + 错误提示；409 时重新拉取看板。
- **实时更新（SSE）**：创建/修改/删除/导入广播给所有页面；自动重连（指数退避，成功连接后重置）；页面卸载时关闭连接（引用计数 + 3s 宽限期避免路由切换抖动）。
- **导入导出**：导出全部任务为 JSON 下载；导入逐条校验并**报告第几条数据有问题**，任何失败都不会破坏原有数据。
- **键盘操作**：`/` 聚焦搜索、`n` 新建任务、`Esc` 关闭弹窗、`Ctrl/Cmd+Enter` 提交表单；输入框内不误触发。
- **响应式**：桌面表格 / 移动端卡片布局，看板可横向滚动，弹窗不超屏。

## 数据存储方式

- 数据保存在单个本地 JSON 文件（默认 `backend/data/tasks.json`，结构 `{ schemaVersion: 1, tasks: [] }`）。
- **并发写安全**：进程内所有写操作先同步修改内存态（Node 单线程天然无交错），再进入**写入队列串行落盘**，杜绝并发写覆盖。
- **崩溃安全**：每次写入先写 `*.tmp` 临时文件并 `fsync`，再原子 `rename` 替换目标文件；即使中途崩溃，旧文件或新文件必有一个完整，不会出现半截 JSON。
- 启动时文件损坏会给出明确报错提示，而不是静默清空数据。
- 明确不保证多进程同时写同一文件（本地单服务场景），这是已知限制之一。

## 并发控制方案

采用**乐观并发控制（optimistic concurrency）**：每个任务带 `version` 字段，每次修改 +1。
客户端更新时携带旧 `version`；后端比对不一致时返回 **409 `VERSION_CONFLICT`**，
前端提示「该任务已经被其他操作修改，请重新加载后再保存」并提供一键重新加载。
批量操作（batch-update）按「后写覆盖」处理并照常递增 version，不参与冲突检测（文档化取舍）。

配合前端：

- **Kanban 乐观更新**：拖拽后 UI 立即变化 → 请求后端 → 成功保持（应用返回的新 version）→ 失败回滚快照并提示。可用 `DEV_FAIL_RATE=0.4 npm run dev` 观察回滚行为。
- **请求竞态保护**：列表请求带自增序号，过期响应直接丢弃，快速连续改筛选不会出现旧数据覆盖新数据。

## SSE 实现方式

- 后端 `GET /api/events` 输出 `text/event-stream`，每 25s 心跳注释帧防中间层断开；事件总线持有所有连接，写操作完成后广播。
- 前端 `TaskEventStream`（`frontend/src/api/events.ts`）：
  - 引用计数连接管理：页面挂载时 `connect()`，卸载时 `disconnect()`（3s 宽限期后真正关闭，避免路由切换瞬间重建）；
  - `onerror` 后关闭旧连接并**指数退避重连**（1s → 2s → 4s → … 上限 30s），连接成功后重置退避；
  - 收到事件后各 store 增量更新：列表就地替换/移除条目并轻量重拉修正总数，统计与看板做 400ms 节流刷新，Dashboard 数据即时同步。

## 性能设计

面向 10,000 条任务量级：

- 服务端分页（默认 20 条/页，上限 100），前端**从不**一次拉全量；
- 搜索 300ms 防抖 + 请求竞态丢弃（过期响应不落地）；
- 看板每列最多拉取 100 条（后端 pageSize 上限）并显示截断提示；
- tags/assignees 元数据只拉一次，SSE 事件后节流刷新；
- 所有窗口级事件监听（快捷键/SSE/表单提交）都在组件卸载时清理；
- 列表渲染仅当前页数据，Vue 按 key 复用节点，不做全量虚拟列表（分页已足够）。

## 已知限制

- 单进程存储：不支持多个后端进程同时写同一数据文件（本地单服务场景足够）。
- 无鉴权：面向本机个人使用，`DELETE /api/tasks/:id` 等接口未做身份校验。
- 导入为「整体替换」而非合并，前端导入前有二次确认。
- 种子数据为随机生成，其中「高优先级」「逾期」等统计口径为演示数据。
- E2E 固定使用 Chromium；其他浏览器未纳入 CI 矩阵。
- 未引入 Prettier，代码格式依赖手写规范（ESLint 仅保留语义规则）。
