import { afterEach, describe, expect, it } from 'vitest'
import {
  isTargetBusy,
  isTyping,
  keyOf,
  shouldFire,
  type Combo,
  type KeyRule,
} from './hotkeys'

/**
 * The events are dispatched rather than constructed, because the two things
 * under test — `target` and `defaultPrevented` — only exist on an event that
 * has actually travelled through the DOM.
 */
function press(el: Element, init: KeyboardEventInit = {}): KeyboardEvent {
  const event = new KeyboardEvent('keydown', {
    key: 'ArrowLeft',
    bubbles: true,
    cancelable: true,
    ...init,
  })
  el.dispatchEvent(event)
  return event
}

function mount(html: string): Element {
  document.body.innerHTML = html
  return document.body.firstElementChild!
}

afterEach(() => {
  document.body.innerHTML = ''
})

describe('isTargetBusy', () => {
  it('leaves the keypress alone while the user is typing', () => {
    for (const html of [
      '<input />',
      '<textarea></textarea>',
      '<select></select>',
      '<div contenteditable="true"></div>',
      // The post body: a ProseMirror editor is a div, not a textarea.
      '<div role="textbox" contenteditable="true"></div>',
    ]) {
      expect(isTargetBusy(mount(html))).toBe(true)
    }
  })

  it('leaves the arrow-driven widgets to steer themselves', () => {
    for (const role of [
      'dialog',
      'menu',
      'listbox',
      'combobox',
      'tablist',
      'grid',
    ]) {
      expect(isTargetBusy(mount(`<div role="${role}"></div>`))).toBe(true)
    }
  })

  it('counts a target *inside* something that owns the key', () => {
    // The button is not itself a typing target, but the dialog around it
    // traps focus — the keypress is the dialog's.
    const dialog = mount('<div role="dialog"><button></button></div>')
    expect(isTargetBusy(dialog.querySelector('button'))).toBe(true)
  })

  it('lets a box through, so a list keeps its keys after a click on one', () => {
    for (const html of [
      '<input type="checkbox" />',
      '<input type="radio" />',
      '<button role="checkbox"></button>',
    ])
      expect(isTargetBusy(mount(html))).toBe(false)
  })

  it('lets an ordinary control through', () => {
    const page = mount('<div><button></button><a href="#"></a></div>')
    expect(isTargetBusy(page.querySelector('button'))).toBe(false)
    expect(isTargetBusy(page.querySelector('a'))).toBe(false)
  })

  it('claims nothing when there is no element to ask', () => {
    expect(isTargetBusy(null)).toBe(false)
    expect(isTargetBusy(window)).toBe(false)
  })
})

describe('isTyping', () => {
  it('is text entry only, not a dialog around a button', () => {
    expect(isTyping(mount('<textarea></textarea>'))).toBe(true)
    const dialog = mount('<div role="dialog"><button></button></div>')
    expect(isTyping(dialog.querySelector('button'))).toBe(false)
  })
})

describe('keyOf', () => {
  const key = (init: KeyboardEventInit) =>
    keyOf(new KeyboardEvent('keydown', init))

  it('is the key, letters in lower case', () => {
    expect(key({ key: 'g' })).toBe('g')
    expect(key({ key: 'X', shiftKey: true })).toBe('x')
    expect(key({ key: 'ArrowDown' })).toBe('ArrowDown')
    expect(key({ key: '?' })).toBe('?')
  })

  it('reads a non-Latin layout’s letter by its position', () => {
    // Ukrainian: the G key types п, the [ key х, the J key о.
    expect(key({ key: 'п', code: 'KeyG' })).toBe('g')
    expect(key({ key: 'о', code: 'KeyJ' })).toBe('j')
    expect(key({ key: 'х', code: 'BracketLeft' })).toBe('[')
    expect(key({ key: 'ї', code: 'BracketRight' })).toBe(']')
  })

  it('keeps a Latin layout’s own letters', () => {
    // AZERTY: the key in QWERTY's Q place types a.
    expect(key({ key: 'a', code: 'KeyQ' })).toBe('a')
  })
})

describe('shouldFire', () => {
  const at = (
    init: KeyboardEventInit,
    combo: Combo,
    rule: KeyRule = {},
    html = '<div tabindex="0"></div>',
    singleKeys = true,
  ) => {
    let fired: boolean | undefined
    const el = mount(html)
    el.addEventListener('keydown', (e) => {
      fired = shouldFire(e as KeyboardEvent, combo, rule, singleKeys)
    })
    press(el, init)
    return fired
  }

  it('takes a bare key, and nothing with ⌘, Ctrl or Alt on it', () => {
    expect(at({ key: 'g' }, { key: 'g' })).toBe(true)
    for (const mod of ['metaKey', 'ctrlKey', 'altKey'])
      expect(at({ key: 'g', [mod]: true }, { key: 'g' })).toBe(false)
  })

  it('never takes ⌘B, which is bold in the editors', () => {
    expect(at({ key: 'b', metaKey: true }, { key: 'b' })).toBe(false)
    expect(at({ key: 'b', ctrlKey: true }, { key: 'b' })).toBe(false)
  })

  it('reads Shift as part of the combo', () => {
    expect(at({ key: 'X', shiftKey: true }, { key: 'x' })).toBe(false)
    expect(at({ key: 'X', shiftKey: true }, { key: 'x', shift: true })).toBe(
      true,
    )
    expect(at({ key: 'x' }, { key: 'x', shift: true })).toBe(false)
  })

  it('takes `?` with Shift, and `[` `]` typed with AltGr, never Ctrl alone', () => {
    const layout = { altGr: true, shiftFree: true }
    expect(at({ key: '?', shiftKey: true }, { key: '?' }, layout)).toBe(true)
    // AltGr arrives as Ctrl + Alt on Windows and as Alt on a Mac.
    expect(at({ key: '[', altKey: true }, { key: '[' }, layout)).toBe(true)
    expect(
      at({ key: ']', ctrlKey: true, altKey: true }, { key: ']' }, layout),
    ).toBe(true)
    expect(at({ key: ']', ctrlKey: true }, { key: ']' }, layout)).toBe(false)
    expect(at({ key: '[', metaKey: true }, { key: '[' }, layout)).toBe(false)
  })

  it('repeats only where the rule says so', () => {
    expect(at({ key: 'g', repeat: true }, { key: 'g' })).toBe(false)
    expect(at({ key: 'j', repeat: true }, { key: 'j' }, { repeat: true })).toBe(
      true,
    )
  })

  it('stays out of a field, and out of a dialog unless it is the dialog’s', () => {
    expect(at({ key: 'g' }, { key: 'g' }, {}, '<input />')).toBe(false)
    const inDialog = '<div role="dialog" tabindex="0"></div>'
    expect(at({ key: '?' }, { key: '?' }, {}, inDialog)).toBe(false)
    expect(at({ key: '?' }, { key: '?' }, { dialog: true }, inDialog)).toBe(
      true,
    )
  })

  it('keeps one-key shortcuts quiet when they are switched off', () => {
    expect(at({ key: 'j' }, { key: 'j' }, {}, undefined, false)).toBe(false)
    expect(
      at({ key: 'ArrowDown' }, { key: 'ArrowDown' }, {}, undefined, false),
    ).toBe(true)
  })

  it('leaves a key someone nearer has handled', () => {
    let fired: boolean | undefined
    const el = mount('<div tabindex="0"></div>')
    el.addEventListener('keydown', (e) => e.preventDefault())
    window.addEventListener(
      'keydown',
      (e) => (fired = shouldFire(e, { key: 'g' })),
      { once: true },
    )
    press(el, { key: 'g' })
    expect(fired).toBe(false)
  })
})
