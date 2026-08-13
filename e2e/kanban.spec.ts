// E2E：看板拖拽修改状态并持久化（乐观更新 + 后端落盘）

import { expect, test } from '@playwright/test'

test('拖拽卡片到其他列，刷新后状态保持', async ({ page }) => {
  await page.goto('/kanban')
  const todoColumn = page.getByTestId('kanban-column-todo')
  const inProgressColumn = page.getByTestId('kanban-column-in-progress')

  await expect(todoColumn.getByTestId('kanban-card').first()).toBeVisible()

  const title = 'E2E 待办任务 1'
  const card = page
    .getByTestId('kanban-card')
    .filter({ has: page.getByText(title, { exact: true }) })
  await expect(card).toBeVisible()

  // 拖拽 Todo -> In Progress
  await card.dragTo(inProgressColumn)
  await expect(
    inProgressColumn
      .getByTestId('kanban-card')
      .filter({ has: page.getByText(title, { exact: true }) }),
  ).toBeVisible()
  await expect(
    todoColumn.getByTestId('kanban-card').filter({ has: page.getByText(title, { exact: true }) }),
  ).toHaveCount(0)

  // 刷新页面，后端已持久化
  await page.reload()
  await expect(
    inProgressColumn
      .getByTestId('kanban-card')
      .filter({ has: page.getByText(title, { exact: true }) }),
  ).toBeVisible()
})

test('通过快捷按钮移动任务同样持久化', async ({ page }) => {
  await page.goto('/kanban')
  const todoColumn = page.getByTestId('kanban-column-todo')
  const inProgressColumn = page.getByTestId('kanban-column-in-progress')

  const title = 'E2E 待办任务 2'
  const card = todoColumn
    .getByTestId('kanban-card')
    .filter({ has: page.getByText(title, { exact: true }) })
  await expect(card).toBeVisible()

  await card.getByTestId('move-to-in-progress').click()
  await expect(
    inProgressColumn
      .getByTestId('kanban-card')
      .filter({ has: page.getByText(title, { exact: true }) }),
  ).toBeVisible()

  await page.reload()
  await expect(
    inProgressColumn
      .getByTestId('kanban-card')
      .filter({ has: page.getByText(title, { exact: true }) }),
  ).toBeVisible()
})
