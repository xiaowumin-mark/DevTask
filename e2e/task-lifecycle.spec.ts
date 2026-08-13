// E2E：完整任务生命周期
// 打开应用 -> 创建任务 -> 搜索任务 -> 修改状态 -> 刷新页面确认持久化 -> 删除任务

import { expect, test } from '@playwright/test'

test('任务生命周期：创建 → 搜索 → 修改 → 刷新持久化 → 删除', async ({ page }) => {
  const title = `E2E 生命周期任务 ${Date.now()}`

  // 打开应用，Dashboard 统计来自后端
  await page.goto('/')
  await expect(page.getByTestId('stat-total')).toBeVisible()
  await expect(page.getByTestId('stat-total')).toContainText(/\d+/)

  // 快捷键 n 打开新建任务弹窗
  await page.keyboard.press('n')
  const modal = page.getByRole('dialog', { name: '新建任务' })
  await expect(modal).toBeVisible()

  await modal.getByTestId('create-title').fill(title)
  await modal.getByTestId('create-description').fill('E2E 创建的任务描述')
  await modal.getByTestId('create-priority').selectOption('high')
  await modal.getByTestId('create-estimated').fill('30')

  // Ctrl + Enter 提交
  await modal.getByTestId('create-title').press('Control+Enter')

  // 创建成功后跳转到详情页
  await expect(page).toHaveURL(/\/tasks\//)
  await expect(page.getByTestId('detail-title')).toHaveValue(title)

  // 修改状态为 done 并保存
  await page.getByTestId('detail-status').selectOption('done')
  await page.getByTestId('detail-status').press('Control+Enter')
  await expect(page.getByTestId('status-badge')).toContainText('已完成')

  // 刷新页面，数据仍然存在且状态保持
  await page.reload()
  await expect(page.getByTestId('detail-title')).toHaveValue(title)
  await expect(page.getByTestId('detail-status')).toHaveValue('done')

  // 回到任务列表，用 / 快捷键聚焦搜索框并搜索
  await page.getByRole('link', { name: '任务列表' }).click()
  await expect(page.getByTestId('search-input')).toBeVisible()
  await page.keyboard.press('/')
  await expect(page.getByTestId('search-input')).toBeFocused()
  await page.getByTestId('search-input').fill(title)

  // 搜索结果只包含该任务
  await expect(page.getByTestId('task-row')).toHaveCount(1)
  await expect(page.getByTestId('task-row').first()).toContainText(title)

  // 删除任务（二次确认）
  await page.getByTestId('task-row').first().getByTestId('row-delete').click()
  await expect(page.getByTestId('confirm-yes')).toBeVisible()
  await page.getByTestId('confirm-yes').click()

  // 删除后列表为空
  await expect(page.getByTestId('empty-state')).toBeVisible()
  await expect(page.getByTestId('task-row')).toHaveCount(0)
})
