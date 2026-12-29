import { afterEach, describe, expect, it, vi } from 'vitest'
import { FOLD_KEYS } from './foldKeys'

/**
 * ← from a post whose folded row the virtual table no longer renders: it is
 * scrolled back and landed on once drawn (CON-640). The path with the row
 * rendered is in `folding.test.tsx`.
 */

const ROW = 34

function row(inner: string): HTMLElement {
  const el = document.createElement('div')
  el.setAttribute('data-list-row', '')
  el.tabIndex = -1
  el.innerHTML = inner
  Object.defineProperty(el, 'offsetHeight', { value: ROW })
  return el
}

afterEach(() => {
  document.body.innerHTML = ''
  vi.restoreAllMocks()
})

describe('← from a post under a folded row out of the window', () => {
  it('scrolls it back and lands on it once drawn', () => {
    const scroller = document.createElement('div')
    scroller.style.overflowY = 'auto'
    let scrollTop = 1000
    Object.defineProperty(scroller, 'scrollTop', {
      get: () => scrollTop,
      set: (v: number) => (scrollTop = v),
    })
    const rows = document.createElement('div')
    scroller.append(rows)
    document.body.append(scroller)
    // The third post of the message; its folded row isn't rendered.
    const member = row(
      '<a data-fold-member="fold:pc1" data-fold-index="2">X</a>',
    )
    rows.append(member)
    Element.prototype.scrollIntoView = vi.fn()
    const frames: FrameRequestCallback[] = []
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
      frames.push(cb)
      return frames.length
    })

    // Claimed, not passed on to the screen's step keys.
    expect(FOLD_KEYS['list.collapse'](member)).toBeUndefined()
    expect(scrollTop).toBe(1000 - 3 * ROW)

    // The scroll renders it; two frames later the cursor lands on it.
    const parent = row(
      '<button data-fold-toggle="fold:pc1" aria-expanded="true"></button>',
    )
    rows.prepend(parent)
    frames.shift()!(0)
    frames.shift()!(0)
    expect(document.activeElement).toBe(parent)
  })

  it('passes ← on from a row that is neither', () => {
    const plain = row('<a>Post</a>')
    document.body.append(plain)
    expect(FOLD_KEYS['list.collapse'](plain)).toBe(false)
    expect(FOLD_KEYS['list.expand'](plain)).toBe(false)
  })
})
