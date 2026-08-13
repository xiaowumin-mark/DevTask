// 键盘事件辅助：避免在输入框内误触发全局快捷键

export function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  const tag = target.tagName
  // jsdom 的 isContentEditable 支持不完整，同时兜底检查 contenteditable 属性
  const editable =
    target.isContentEditable === true || target.getAttribute('contenteditable') === 'true'
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || editable
}

export function hasModifierKeys(event: KeyboardEvent): boolean {
  return event.metaKey || event.ctrlKey || event.altKey
}

/** Ctrl/Cmd + Enter 提交快捷键 */
export function isSubmitShortcut(event: KeyboardEvent): boolean {
  return event.key === 'Enter' && (event.metaKey || event.ctrlKey)
}
