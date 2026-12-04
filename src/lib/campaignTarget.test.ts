import { describe, expect, it } from 'vitest'
import { takesType } from './campaignTarget'

describe('takesType', () => {
  it('reads an empty selection, or no entry, as no restriction', () => {
    expect(takesType([], 'thread')).toBe(true)
    expect(takesType(undefined, 'thread')).toBe(true)
  })

  it('otherwise takes only what is selected', () => {
    expect(takesType(['text-post', 'thread'], 'thread')).toBe(true)
    expect(takesType(['text-post'], 'thread')).toBe(false)
  })
})
