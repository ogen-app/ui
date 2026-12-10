import { describe, expect, it, vi } from 'vitest'
import { dispatchShortcut } from '@/hooks/useShortcuts'
import type {
  ShortcutHandlers,
  ShortcutRegistration,
} from '@/stores/shortcutsStore'
import type { ShortcutScope } from '@/lib/shortcuts'

const reg = (
  scope: ShortcutScope,
  handlers: ShortcutHandlers,
): ShortcutRegistration => ({
  scope,
  ids: Object.keys(handlers),
  handlers: { current: handlers },
})

function press(init: KeyboardEventInit): KeyboardEvent {
  const event = new KeyboardEvent('keydown', { cancelable: true, ...init })
  document.body.dispatchEvent(event)
  return event
}

describe('dispatchShortcut', () => {
  it('hands the key to the handler whose shortcut it is', () => {
    const toggle = vi.fn()
    const event = press({ key: '[' })
    expect(
      dispatchShortcut(event, [reg('app', { 'panel.menu': toggle })], true),
    ).toBe(true)
    expect(toggle).toHaveBeenCalledOnce()
    expect(event.defaultPrevented).toBe(true)
  })

  it('lets a list win over its screen, and the newest of one scope win', () => {
    const screenStep = vi.fn()
    const older = vi.fn()
    const newer = vi.fn()
    dispatchShortcut(
      press({ key: 'j' }),
      [
        reg('list', { 'list.next': older }),
        reg('list', { 'list.next': newer }),
      ],
      true,
    )
    expect(newer).toHaveBeenCalledOnce()
    expect(older).not.toHaveBeenCalled()

    dispatchShortcut(
      press({ key: 'ArrowLeft' }),
      [reg('screen', { 'step.previous': screenStep })],
      true,
    )
    expect(screenStep).toHaveBeenCalledOnce()
  })

  it('passes a key on when its handler says there is nothing to do', () => {
    const declined = vi.fn(() => false as const)
    const taken = vi.fn()
    const event = press({ key: 'j' })
    dispatchShortcut(
      event,
      [
        reg('list', { 'list.next': taken }),
        reg('list', { 'list.next': declined }),
      ],
      true,
    )
    expect(declined).toHaveBeenCalledOnce()
    expect(taken).toHaveBeenCalledOnce()
  })

  it('leaves the key native when nobody takes it', () => {
    const event = press({ key: 'ArrowRight' })
    expect(
      dispatchShortcut(
        event,
        [reg('screen', { 'step.next': undefined })],
        true,
      ),
    ).toBe(false)
    expect(event.defaultPrevented).toBe(false)
  })

  it('reads a Ukrainian layout’s letter by its key', () => {
    const open = vi.fn()
    dispatchShortcut(
      press({ key: 'щ', code: 'KeyO' }),
      [reg('app', { 'panel.assistant': open })],
      true,
    )
    expect(open).toHaveBeenCalledOnce()
  })

  it('never answers ⌘B', () => {
    const toggle = vi.fn()
    dispatchShortcut(
      press({ key: 'b', metaKey: true }),
      [reg('app', { 'panel.menu': toggle })],
      true,
    )
    expect(toggle).not.toHaveBeenCalled()
  })

  it('stays quiet on one-key shortcuts when they are switched off', () => {
    const next = vi.fn()
    dispatchShortcut(
      press({ key: 'j' }),
      [reg('list', { 'list.next': next })],
      false,
    )
    expect(next).not.toHaveBeenCalled()
    dispatchShortcut(
      press({ key: 'ArrowDown' }),
      [reg('list', { 'list.next': next })],
      false,
    )
    expect(next).toHaveBeenCalledOnce()
  })
})
