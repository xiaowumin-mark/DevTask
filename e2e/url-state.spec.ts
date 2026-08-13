// E2E：筛选状态与 URL 双向同步
// 打开任务列表 -> 设置筛选/排序/分页 -> 刷新页面 -> URL 状态仍然存在 -> 前进后退恢复

import { expect, test } from '@playwright/test'

test('筛选状态同步到 URL，刷新与后退后恢复', async ({ page }) => {
  await page.goto('/tasks')
  await expect(page.getByTestId('task-row').first()).toBeVisible()

  // 设置筛选条件（E2E 种子数据保证 in-progress + high 有 25 条，pageSize=10 时存在第 2 页）
  await page.getByTestId('filter-status').selectOption('in-progress')
  await page.getByTestId('filter-priority').selectOption('high')
  await page.getByTestId('sort-field').selectOption('createdAt')
  await page.getByTestId('sort-order').click() // 切到升序
  await page.getByTestId('page-size').selectOption('10')

  // URL 同步
  await expect(page).toHaveURL(/status=in-progress/)
  await expect(page).toHaveURL(/priority=high/)
  await expect(page).toHaveURL(/sort=createdAt/)
  await expect(page).toHaveURL(/order=asc/)
  await expect(page).toHaveURL(/pageSize=10/)

  // 翻到第 2 页，URL 包含 page=2
  await page.getByTestId('page-btn-2').click()
  await expect(page).toHaveURL(/page=2/)

  // 刷新页面，筛选状态与 URL 全部保留
  await page.reload()
  await expect(page.getByTestId('filter-status')).toHaveValue('in-progress')
  await expect(page.getByTestId('filter-priority')).toHaveValue('high')
  await expect(page.getByTestId('sort-field')).toHaveValue('createdAt')
  await expect(page.getByTestId('page-size')).toHaveValue('10')
  await expect(page).toHaveURL(/page=2/)
  await expect(page).toHaveURL(/status=in-progress/)

  // 前进 / 后退：去仪表盘再后退，筛选状态正确恢复
  await page.getByRole('link', { name: '仪表盘' }).click()
  await expect(page).toHaveURL(/\/$/)
  await page.goBack()
  await expect(page.getByTestId('filter-status')).toHaveValue('in-progress')
  await expect(page.getByTestId('filter-priority')).toHaveValue('high')
  await expect(page.getByTestId('sort-field')).toHaveValue('createdAt')
  await expect(page).toHaveURL(/status=in-progress/)
  await expect(page).toHaveURL(/page=2/)

  // 清除筛选后 URL 恢复干净
  await page.getByTestId('clear-filters').click()
  await expect(page).not.toHaveURL(/status=in-progress/)
  await expect(page.getByTestId('filter-status')).toHaveValue('')
})
