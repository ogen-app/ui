import { describe, expect, it } from 'vitest'

import { FORMATS, shapeOf } from './formats'
import {
  layText,
  place,
  spanOf,
  wrap,
  type Canvas,
  type Measure,
  type PlaceOptions,
} from './layout'
import type {
  AxisRule,
  Element,
  Template,
  TextElement,
  TextStyle,
} from './model'
import { canvasOf, coverCrop } from './render'
import {
  dependentsOf,
  fitRule,
  removeElement,
  reorder,
  withMode,
  withTarget,
  writeRule,
} from './rules'
import { BASE_STYLE, starters } from './templates'

/** Every character half an em wide: predictable, and enough to wrap on. */
const measure: Measure = (text, font) => text.length * font.size * 0.5

const NO_SAFE = { top: 0, right: 0, bottom: 0, left: 0 }
const square: Canvas = {
  width: 1000,
  height: 1000,
  shape: 'square',
  safe: NO_SAFE,
}
const story: Canvas = {
  width: 1080,
  height: 1920,
  shape: 'tall',
  safe: { top: 0.13, right: 0, bottom: 0.18, left: 0 },
}

const options = (copy: Partial<PlaceOptions['copy']> = {}): PlaceOptions => ({
  copy: { headline: '', subline: '', cta: '', ...copy },
  families: { display: 'D', body: 'B' },
  measure,
  base: { width: 1000, height: 1000 },
})

const start = (offset: number, size: number, to = 'canvas'): AxisRule => ({
  mode: 'start',
  start: { to, edge: 'start', offset },
  size,
})

function block(id: string, x: AxisRule, y: AxisRule): Element {
  return {
    id,
    kind: 'text',
    slot: null,
    content: '',
    sizing: 'fixed',
    style: BASE_STYLE,
    fill: { color: 'accent', opacity: 1, fade: null },
    radius: 0,
    padX: 0,
    padY: 0,
    x,
    y,
  }
}

function words(
  id: string,
  slot: TextElement['slot'],
  x: AxisRule,
  y: AxisRule,
  style: Partial<TextStyle> = {},
): TextElement {
  return {
    id,
    kind: 'text',
    slot,
    content: '',
    sizing: 'autoHeight',
    style: { ...BASE_STYLE, size: 20, minSize: 20, lineHeight: 1, ...style },
    fill: null,
    radius: 0,
    padX: 0,
    padY: 0,
    x,
    y,
  }
}

const template = (
  elements: Element[],
  extra: Partial<Template> = {},
): Template => ({
  id: 't',
  name: 'T',
  base: 'instagram-square',
  background: 'background',
  elements,
  ...extra,
})

describe('place: constraints', () => {
  it('pins to a side, stretches between two, centres and scales', () => {
    const t = template([
      block('a', start(60, 220), {
        mode: 'end',
        end: { to: 'canvas', edge: 'end', offset: 50 },
        size: 70,
      }),
      block(
        'b',
        {
          mode: 'stretch',
          start: { to: 'canvas', edge: 'start', offset: 60 },
          end: { to: 'canvas', edge: 'end', offset: 60 },
        },
        {
          mode: 'center',
          center: { to: 'canvas', edge: 'center', offset: 0 },
          size: 100,
        },
      ),
      block(
        'c',
        { mode: 'scale', to: 'canvas', start: 0.25, size: 0.5 },
        start(0, 10),
      ),
    ])
    const { byId } = place(t, square, options())
    expect(byId.get('a')!.box).toEqual({ x: 60, y: 880, w: 220, h: 70 })
    expect(byId.get('b')!.box).toEqual({ x: 60, y: 450, w: 880, h: 100 })
    expect(byId.get('c')!.box.x).toBe(250)
    expect(byId.get('c')!.box.w).toBe(500)
  })

  it('measures from the safe area when asked, so copy clears a story’s chrome', () => {
    const t = template([
      block('a', start(0, 10), {
        mode: 'stretch',
        start: { to: 'safe', edge: 'start', offset: 0 },
        end: { to: 'safe', edge: 'end', offset: 0 },
      }),
    ])
    const { box } = place(t, story, options()).byId.get('a')!
    expect(box.y).toBeCloseTo(1920 * 0.13)
    expect(box.y + box.h).toBeCloseTo(1920 * (1 - 0.18))
  })

  it('scales lengths by the shorter side, so a margin keeps its proportion', () => {
    const t = template([block('a', start(100, 200), start(100, 200))])
    const banner: Canvas = {
      width: 1600,
      height: 500,
      shape: 'wide',
      safe: NO_SAFE,
    }
    expect(place(t, banner, options()).byId.get('a')!.box).toEqual({
      x: 50,
      y: 50,
      w: 100,
      h: 100,
    })
  })

  it('applies the shape’s override, and a tall canvas borrows the portrait one', () => {
    const t = template([block('a', start(0, 100), start(0, 100))], {
      overrides: { portrait: { a: { x: start(0, 300) } } },
    })
    expect(place(t, story, options()).byId.get('a')!.box.w).toBeCloseTo(
      300 * 1.08,
    )
    expect(place(t, square, options()).byId.get('a')!.box.w).toBe(100)
  })
})

describe('place: pinned to each other', () => {
  const stack = () =>
    template([
      words('headline', 'headline', start(0, 200), start(100, 0)),
      words('subline', 'subline', start(0, 200), {
        mode: 'start',
        start: { to: 'headline', edge: 'end', offset: 10 },
        size: 0,
      }),
      words('cta', 'cta', start(0, 200), {
        mode: 'start',
        start: { to: 'subline', edge: 'end', offset: 10 },
        size: 0,
      }),
    ])

  it('moves what is pinned under a headline when the headline wraps', () => {
    // 10px a character at size 20: 200px holds twenty.
    const short = place(
      stack(),
      square,
      options({ headline: 'one line', subline: 'sub' }),
    )
    const long = place(
      stack(),
      square,
      options({ headline: 'this headline needs two lines', subline: 'sub' }),
    )
    expect(short.byId.get('subline')!.box.y).toBe(100 + 20 + 10)
    expect(long.byId.get('subline')!.box.y).toBe(100 + 40 + 10)
  })

  it('closes the gap an empty slot would leave', () => {
    const { byId } = place(
      stack(),
      square,
      options({ headline: 'head', cta: 'go' }),
    )
    expect(byId.get('subline')!.empty).toBe(true)
    // The button sits where the subline would have: under the headline, one gap.
    expect(byId.get('cta')!.box.y).toBe(100 + 20 + 10)
  })

  it('falls back to the canvas rather than looping on a circular pin', () => {
    const t = template([
      block('a', start(0, 10), {
        mode: 'start',
        start: { to: 'b', edge: 'end', offset: 5 },
        size: 10,
      }),
      block('b', start(0, 10), {
        mode: 'start',
        start: { to: 'a', edge: 'end', offset: 5 },
        size: 10,
      }),
    ])
    const { byId } = place(t, square, options())
    expect(byId.get('a')).toBeDefined()
    expect(byId.get('b')).toBeDefined()
  })
})

describe('shapeOf', () => {
  it('sorts every format into the shape its layout varies by', () => {
    expect(
      Object.fromEntries(
        FORMATS.map((f) => [f.id, shapeOf(f.width, f.height)]),
      ),
    ).toEqual({
      'instagram-square': 'square',
      'instagram-portrait': 'portrait',
      'instagram-story': 'tall',
      'linkedin-landscape': 'wide',
      'linkedin-square': 'square',
      'x-landscape': 'wide',
      'threads-portrait': 'portrait',
    })
  })
})

describe('wrap', () => {
  const font = { family: 'Test', weight: 400, size: 10 }

  it('breaks on words and keeps the author’s line breaks', () => {
    // 5px a character: 50px holds ten.
    expect(wrap('one two three\nfour', 50, 9, measure, font)).toEqual([
      'one two',
      'three',
      'four',
    ])
  })

  it('splits a word longer than the line rather than overflowing', () => {
    expect(wrap('abcdefghijkl', 50, 9, measure, font)).toEqual([
      'abcdefghij',
      'kl',
    ])
  })

  it('ends clipped text in an ellipsis', () => {
    const lines = wrap('aaa bbb ccc ddd eee', 40, 2, measure, font)
    expect(lines).toHaveLength(2)
    expect(lines[1]?.endsWith('…')).toBe(true)
  })
})

describe('layText', () => {
  const style: TextStyle = {
    ...BASE_STYLE,
    size: 20,
    minSize: 10,
    lineHeight: 1,
    maxLines: 2,
  }
  const pad = { x: 0, y: 0 }

  it('never wraps an auto-width box', () => {
    const laid = layText(
      'one two three',
      style,
      pad,
      { maxWidth: null, maxHeight: null },
      1,
      'F',
      measure,
    )
    expect(laid.lines).toEqual(['one two three'])
    expect(laid.width).toBe(130)
  })

  it('shrinks before it cuts a line, and never below the floor', () => {
    // 30 characters: three lines of 100px at 20, two at 14ish.
    const text = 'aaaa bbbb cccc dddd eeee ffff'
    const laid = layText(
      text,
      style,
      pad,
      { maxWidth: 100, maxHeight: null },
      1,
      'F',
      measure,
    )
    expect(laid.lines.length).toBeLessThanOrEqual(2)
    expect(laid.font.size).toBeLessThan(20)
    expect(laid.font.size).toBeGreaterThanOrEqual(10)
    expect(laid.lines.join('')).not.toContain('…')

    const tooMuch = layText(
      text.repeat(4),
      style,
      pad,
      { maxWidth: 100, maxHeight: null },
      1,
      'F',
      measure,
    )
    expect(tooMuch.font.size).toBe(10)
    expect(tooMuch.lines).toHaveLength(2)
    expect(tooMuch.lines[1]?.endsWith('…')).toBe(true)
  })

  it('fits a fixed box by its height', () => {
    const laid = layText(
      'aaaa bbbb cccc',
      { ...style, maxLines: 0 },
      pad,
      { maxWidth: 100, maxHeight: 15 },
      1,
      'F',
      measure,
    )
    expect(laid.height).toBeLessThanOrEqual(15)
  })
})

describe('rules: a gesture keeps the constraints', () => {
  const t = template([
    block('a', start(100, 200), {
      mode: 'end',
      end: { to: 'canvas', edge: 'end', offset: 100 },
      size: 100,
    }),
    block(
      'b',
      { mode: 'scale', to: 'canvas', start: 0.1, size: 0.2 },
      {
        mode: 'center',
        center: { to: 'canvas', edge: 'center', offset: 0 },
        size: 50,
      },
    ),
  ])

  it('lands a dragged box where it was dropped, in every mode', () => {
    const before = place(t, square, options())
    let next = t
    for (const id of ['a', 'b'])
      for (const axis of ['x', 'y'] as const) {
        const placed = before.byId.get(id)!
        const span = spanOf(placed.box, axis)
        const moved = { start: span.start + 37, size: span.size + 12 }
        next = writeRule(
          next,
          id,
          axis,
          fitRule(placed.element[axis], axis, moved, before),
          'square',
        )
      }
    const after = place(next, square, options())
    for (const id of ['a', 'b']) {
      const a = before.byId.get(id)!.box
      const b = after.byId.get(id)!.box
      expect(b.x).toBeCloseTo(a.x + 37, 0)
      expect(b.y).toBeCloseTo(a.y + 37, 0)
      expect(b.w).toBeCloseTo(a.w + 12, 0)
      expect(b.h).toBeCloseTo(a.h + 12, 0)
    }
    expect(next.elements[0]!.y.mode).toBe('end')
    expect(next.elements[1]!.x.mode).toBe('scale')
  })

  it('keeps the box where it is when the constraint or its target changes', () => {
    const before = place(t, square, options())
    const a = before.byId.get('a')!
    const span = spanOf(a.box, 'x')
    for (const mode of ['end', 'stretch', 'center', 'scale'] as const) {
      const rule = withMode(a.element.x, mode, 'x', span, before)
      const after = place(
        writeRule(t, 'a', 'x', rule, 'square'),
        square,
        options(),
      )
      expect(after.byId.get('a')!.box.x, mode).toBeCloseTo(a.box.x, 0)
      expect(after.byId.get('a')!.box.w, mode).toBeCloseTo(a.box.w, 0)
    }
    const yspan = spanOf(a.box, 'y')
    const toB = withTarget(a.element.y, 'end', 'b', 'y', yspan, before)
    const after = place(
      writeRule(t, 'a', 'y', toB, 'square'),
      square,
      options(),
    )
    expect(after.byId.get('a')!.box.y).toBeCloseTo(a.box.y, 0)
  })

  it('edits the override when the base format’s shape has one', () => {
    const withOverride: Template = {
      ...t,
      overrides: { square: { a: { x: start(0, 50) } } },
    }
    const next = writeRule(withOverride, 'a', 'x', start(5, 50), 'square')
    expect(next.overrides?.square?.a?.x).toEqual(start(5, 50))
    expect(next.elements[0]!.x).toEqual(t.elements[0]!.x)
  })
})

describe('rules: structure', () => {
  const chain = template([
    block('a', start(0, 10), start(0, 10)),
    block('b', start(0, 10), {
      mode: 'start',
      start: { to: 'a', edge: 'end', offset: 10 },
      size: 10,
    }),
    block('c', start(0, 10), {
      mode: 'start',
      start: { to: 'b', edge: 'end', offset: 10 },
      size: 10,
    }),
  ])

  it('knows everything measured from an element, however indirectly', () => {
    expect([...dependentsOf(chain, 'a')].sort()).toEqual(['b', 'c'])
    expect(dependentsOf(chain, 'c').size).toBe(0)
  })

  it('re-pins what measured from a deleted element where it stands', () => {
    const before = place(chain, square, options())
    const next = removeElement(chain, 'b', before)
    expect(next.elements.map((e) => e.id)).toEqual(['a', 'c'])
    expect(place(next, square, options()).byId.get('c')!.box).toEqual(
      before.byId.get('c')!.box,
    )
  })

  it('moves an element through the stack', () => {
    const ids = (els: Element[]) => els.map((e) => e.id).join('')
    expect(ids(reorder(chain.elements, 'a', 'front'))).toBe('bca')
    expect(ids(reorder(chain.elements, 'c', 'back'))).toBe('cab')
    expect(ids(reorder(chain.elements, 'a', 'forward'))).toBe('bac')
    expect(ids(reorder(chain.elements, 'c', 'backward'))).toBe('acb')
  })
})

describe('coverCrop', () => {
  it('keeps the focus in the middle when there is room to move', () => {
    const crop = coverCrop(
      { width: 2000, height: 1000 },
      { x: 0, y: 0, w: 100, h: 100 },
      { x: 0.25, y: 0.5 },
    )
    expect(crop).toEqual({ x: 0, y: 0, w: 1000, h: 1000 })
    const right = coverCrop(
      { width: 2000, height: 1000 },
      { x: 0, y: 0, w: 100, h: 100 },
      { x: 0.75, y: 0.5 },
    )
    expect(right.x).toBe(1000)
  })
})

describe('the starters', () => {
  it('keep their words and logo inside the safe area, in every format', () => {
    const copy = {
      headline: 'Plan a month of posts in an afternoon',
      subline: 'One brief, every network, in your voice.',
      cta: 'Start free',
    }
    for (const t of starters()) {
      for (const format of FORMATS) {
        const { placed } = place(t, canvasOf(format), {
          copy,
          families: { display: 'D', body: 'B' },
          measure,
          base: { width: 1080, height: 1350 },
        })
        for (const { element, box, empty } of placed) {
          const isWords = element.kind === 'text' && element.slot !== null
          const isLogo =
            element.kind === 'image' && element.source.kind === 'logo'
          if (!isWords && !isLogo) continue
          const where = `${t.id}/${element.id} in ${format.id}`
          const safe = format.safe
          expect(empty, where).toBe(false)
          expect(box.x, where).toBeGreaterThanOrEqual(
            safe.left * format.width - 0.5,
          )
          expect(box.y, where).toBeGreaterThanOrEqual(
            safe.top * format.height - 0.5,
          )
          expect(box.x + box.w, where).toBeLessThanOrEqual(
            format.width * (1 - safe.right) + 0.5,
          )
          expect(box.y + box.h, where).toBeLessThanOrEqual(
            format.height * (1 - safe.bottom) + 0.5,
          )
        }
      }
    }
  })
})
