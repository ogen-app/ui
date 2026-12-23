import { act, renderHook } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { useTitleDraft } from './useTitleDraft'

function setup(title: string) {
  const hook = renderHook(({ title }) => useTitleDraft(title), {
    initialProps: { title },
  })
  return {
    draft: () => hook.result.current[0],
    type: (next: string) => act(() => hook.result.current[1](next)),
    arrives: (next: string) => hook.rerender({ title: next }),
  }
}

describe('useTitleDraft', () => {
  it('takes a title restored from outside', () => {
    const field = setup('Second')
    field.arrives('First')
    expect(field.draft()).toBe('First')
  })

  it('takes it after typing as well', () => {
    const field = setup('A')
    field.type('AB')
    field.arrives('AB')
    field.arrives('Restored')
    expect(field.draft()).toBe('Restored')
  })

  it('keeps the space being typed when a save comes back trimmed', () => {
    const field = setup('Two')
    field.type('Two ')
    field.arrives('Two ')
    field.arrives('Two')
    expect(field.draft()).toBe('Two ')
  })
})
