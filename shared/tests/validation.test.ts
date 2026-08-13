import { describe, expect, it } from 'vitest'
import { TITLE_MAX_LENGTH } from '../src/constants'
import {
  validateAssignee,
  validateCreateTaskInput,
  validateDescription,
  validateDueDate,
  validateEstimatedMinutes,
  validatePriority,
  validateStatus,
  validateTags,
  validateTitle,
  validateUpdateTaskInput,
} from '../src/validation'

describe('validateTitle', () => {
  it('接受非空标题并去除首尾空格', () => {
    const result = validateTitle('  修复登录问题  ')
    expect(result).toEqual({ ok: true, value: '修复登录问题' })
  })

  it('拒绝空标题', () => {
    expect(validateTitle('   ').ok).toBe(false)
    expect(validateTitle('').ok).toBe(false)
  })

  it('拒绝非字符串标题', () => {
    expect(validateTitle(123).ok).toBe(false)
    expect(validateTitle(null).ok).toBe(false)
  })

  it(`拒绝超过 ${TITLE_MAX_LENGTH} 字符的标题`, () => {
    expect(validateTitle('x'.repeat(TITLE_MAX_LENGTH)).ok).toBe(true)
    expect(validateTitle('x'.repeat(TITLE_MAX_LENGTH + 1)).ok).toBe(false)
  })
})

describe('validateStatus / validatePriority', () => {
  it('接受所有合法状态', () => {
    for (const status of ['todo', 'in-progress', 'done']) {
      expect(validateStatus(status).ok).toBe(true)
    }
  })

  it('拒绝非法状态', () => {
    expect(validateStatus('archived').ok).toBe(false)
    expect(validateStatus(1).ok).toBe(false)
    expect(validateStatus(null).ok).toBe(false)
  })

  it('接受所有合法优先级', () => {
    for (const priority of ['low', 'medium', 'high', 'critical']) {
      expect(validatePriority(priority).ok).toBe(true)
    }
  })

  it('拒绝非法优先级', () => {
    expect(validatePriority('urgent').ok).toBe(false)
    expect(validatePriority(undefined).ok).toBe(false)
  })
})

describe('validateTags', () => {
  it('接受去空格后的 tag 数组', () => {
    const result = validateTags([' bug ', 'api'])
    expect(result).toEqual({ ok: true, value: ['bug', 'api'] })
  })

  it('缺省视为空数组', () => {
    expect(validateTags(undefined)).toEqual({ ok: true, value: [] })
  })

  it('拒绝重复 tag（大小写不敏感）', () => {
    const result = validateTags(['Bug', 'bug'])
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.issues[0]?.path).toBe('tags[1]')
      expect(result.issues[0]?.message).toContain('重复')
    }
  })

  it('拒绝空字符串与非字符串 tag', () => {
    expect(validateTags(['']).ok).toBe(false)
    expect(validateTags(['ok', 123]).ok).toBe(false)
    expect(validateTags('bug').ok).toBe(false)
  })

  it('拒绝过长的 tag 与过多的 tag', () => {
    expect(validateTags(['x'.repeat(51)]).ok).toBe(false)
    const many = Array.from({ length: 21 }, (_, i) => `tag-${i}`)
    expect(validateTags(many).ok).toBe(false)
  })
})

describe('validateAssignee', () => {
  it('null / undefined 视为未分配', () => {
    expect(validateAssignee(null)).toEqual({ ok: true, value: null })
    expect(validateAssignee(undefined)).toEqual({ ok: true, value: null })
    expect(validateAssignee('')).toEqual({ ok: true, value: null })
  })

  it('拒绝非字符串', () => {
    expect(validateAssignee(42).ok).toBe(false)
  })
})

describe('validateDueDate', () => {
  it('接受合法的 YYYY-MM-DD', () => {
    expect(validateDueDate('2024-06-30')).toEqual({ ok: true, value: '2024-06-30' })
  })

  it('拒绝不存在的日历日期', () => {
    expect(validateDueDate('2024-02-30').ok).toBe(false)
    expect(validateDueDate('2023-13-01').ok).toBe(false)
  })

  it('拒绝格式错误的值', () => {
    expect(validateDueDate('2024/06/30').ok).toBe(false)
    expect(validateDueDate('06-30-2024').ok).toBe(false)
    expect(validateDueDate('2024-6-1').ok).toBe(false)
  })

  it('null 与空字符串视为无截止日期', () => {
    expect(validateDueDate(null)).toEqual({ ok: true, value: null })
    expect(validateDueDate('')).toEqual({ ok: true, value: null })
  })
})

describe('validateEstimatedMinutes', () => {
  it('接受正整数', () => {
    expect(validateEstimatedMinutes(15)).toEqual({ ok: true, value: 15 })
  })

  it('拒绝 0 / 负数 / 小数 / 非数字', () => {
    expect(validateEstimatedMinutes(0).ok).toBe(false)
    expect(validateEstimatedMinutes(-5).ok).toBe(false)
    expect(validateEstimatedMinutes(1.5).ok).toBe(false)
    expect(validateEstimatedMinutes('30').ok).toBe(false)
  })

  it('null 视为未估算', () => {
    expect(validateEstimatedMinutes(null)).toEqual({ ok: true, value: null })
  })
})

describe('validateCreateTaskInput', () => {
  it('合法输入返回归一化结果（补默认值）', () => {
    const result = validateCreateTaskInput({ title: ' 新建任务 ' })
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.value.title).toBe('新建任务')
      expect(result.value.status).toBe('todo')
      expect(result.value.priority).toBe('medium')
      expect(result.value.tags).toEqual([])
      expect(result.value.assignee).toBeNull()
    }
  })

  it('非法嵌套字段会透传具体路径', () => {
    const result = validateCreateTaskInput({ title: 'ok', tags: ['a', 'a'] })
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.issues[0]?.path).toContain('tags')
  })

  it('拒绝非对象请求体', () => {
    expect(validateCreateTaskInput(null).ok).toBe(false)
    expect(validateCreateTaskInput([1]).ok).toBe(false)
  })
})

describe('validateUpdateTaskInput', () => {
  it('version 必填且必须是正整数', () => {
    expect(validateUpdateTaskInput({ status: 'done' }).ok).toBe(false)
    expect(validateUpdateTaskInput({ version: 0, status: 'done' }).ok).toBe(false)
    expect(validateUpdateTaskInput({ version: 1.5, status: 'done' }).ok).toBe(false)
    expect(validateUpdateTaskInput({ version: 1, status: 'done' }).ok).toBe(true)
  })

  it('至少需要一个修改字段', () => {
    expect(validateUpdateTaskInput({ version: 1 }).ok).toBe(false)
  })

  it('null 赋值（清空 assignee/dueDate）合法', () => {
    const result = validateUpdateTaskInput({ version: 1, assignee: null, dueDate: null })
    expect(result.ok).toBe(true)
  })

  it('显式传入 undefined 的字段按缺失处理并报错', () => {
    const result = validateUpdateTaskInput({ version: 1, status: undefined })
    expect(result.ok).toBe(false)
  })
})

describe('validateDescription', () => {
  it('缺省为空的描述合法', () => {
    expect(validateDescription(undefined)).toEqual({ ok: true, value: '' })
    expect(validateDescription(null)).toEqual({ ok: true, value: '' })
  })

  it('拒绝非字符串描述', () => {
    expect(validateDescription(123).ok).toBe(false)
  })
})
