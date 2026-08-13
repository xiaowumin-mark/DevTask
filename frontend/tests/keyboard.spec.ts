import { describe, expect, it } from 'vitest'
import { hasModifierKeys, isSubmitShortcut, isTypingTarget } from '../src/utils/keyboard'

function keyEvent(init: KeyboardEventInit = {}): KeyboardEvent {
  return new KeyboardEvent('keydown', init)
}

describe('isTypingTarget', () => {
  it('输入类元素返回 true', () => {
    expect(isTypingTarget(document.createElement('input'))).toBe(true)
    expect(isTypingTarget(document.createElement('textarea'))).toBe(true)
    expect(isTypingTarget(document.createElement('select'))).toBe(true)
  })

  it('contentEditable 元素返回 true', () => {
    const div = document.createElement('div')
    // jsdom 的 contentEditable 属性不完整，用属性赋值 + setAttribute 两种方式覆盖
    div.setAttribute('contenteditable', 'true')
    expect(isTypingTarget(div)).toBe(true)
  })

  it('普通元素与 null 返回 false', () => {
    expect(isTypingTarget(document.createElement('div'))).toBe(false)
    expect(isTypingTarget(document.createElement('button'))).toBe(false)
    expect(isTypingTarget(null)).toBe(false)
  })
})

describe('hasModifierKeys / isSubmitShortcut', () => {
  it('识别 Ctrl / Cmd / Alt 修饰键', () => {
    expect(hasModifierKeys(keyEvent({ ctrlKey: true }))).toBe(true)
    expect(hasModifierKeys(keyEvent({ metaKey: true }))).toBe(true)
    expect(hasModifierKeys(keyEvent({ altKey: true }))).toBe(true)
    expect(hasModifierKeys(keyEvent({ shiftKey: true }))).toBe(false)
  })

  it('Ctrl/Cmd + Enter 为提交快捷键', () => {
    expect(isSubmitShortcut(keyEvent({ key: 'Enter', ctrlKey: true }))).toBe(true)
    expect(isSubmitShortcut(keyEvent({ key: 'Enter', metaKey: true }))).toBe(true)
    expect(isSubmitShortcut(keyEvent({ key: 'Enter' }))).toBe(false)
    expect(isSubmitShortcut(keyEvent({ key: 'a', ctrlKey: true }))).toBe(false)
  })
})
