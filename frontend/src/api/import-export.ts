// 导入导出（导出走浏览器下载，导入先本地解析再提交）

import { ApiError, request } from './client'

export async function downloadExport(): Promise<void> {
  const response = await fetch('/api/export')
  if (!response.ok) {
    let message = `导出失败（HTTP ${response.status}）`
    try {
      const payload = (await response.json()) as { error?: { message?: string } }
      if (payload.error?.message) message = payload.error.message
    } catch {
      // 保持默认错误信息
    }
    throw new ApiError('UNKNOWN', message, response.status)
  }
  const blob = await response.blob()
  const disposition = response.headers.get('content-disposition')
  const match = disposition?.match(/filename="?([^";]+)"?/)
  const filename = match?.[1] ?? 'devtask-export.json'

  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  URL.revokeObjectURL(url)
}

export async function importTasksFile(file: File): Promise<{ imported: number }> {
  const text = await file.text()
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    throw new ApiError('INVALID_JSON', '文件内容不是合法的 JSON')
  }
  return request('/api/import', { method: 'POST', body: parsed, timeoutMs: 60_000 })
}
