import { describe, expect, it } from 'vitest'

import { FORMATS, shapeOf } from './formats'
import {
  layoutText,
  resolveFrame,
  wrap,
  type Canvas,
  type Measure,
} from './layout'
import type { TextItem } from './model'
import { coverCrop, canvasOf } from './render'
import { TEMPLATES } from './templates'

/** Every character half an em wide: predictable, and enough to wrap on. */
const measure: Measure = (text, font) => text.length * font.size * 0.5

const square: Canvas = {
  width: 1000,
  height: 1000,
  shape: 'square',
  safe: { top: 0, right: 0, bottom: 0, left: 0 },
}
const story: Canvas = {
  width: 1080,
  height: 1920,
  shape: 'tall',
  safe: { top: 0.13, right: 0, bottom: 0.18, left: 0 },
}

describe('resolveFrame', () => {
  it('fills the canvas when the frame says nothing', () => {
    expect(resolveFrame({ default: {} }, square)).toEqual({
      x: 0,
      y: 0,
      w: 1000,
      h: 1000,
    })
  })

  it('pins to one side with a size, stretches between two insets', () => {
    // Units are 1% of the shorter side: 6 units of 1000 is 60px.
    const box = resolveFrame(
      { default: { right: 6, bottom: 5, width: 22, height: 7 } },
      square,
    )
    expect(box).toEqual({
      x: 1000 - 60 - 220,
      y: 1000 - 50 - 70,
      w: 220,
      h: 70,
    })
    expect(resolveFrame({ default: { left: 6, right: 6 } }, square).w).toBe(880)
  })

  it('centres a box that has a size and no inset', () => {
    const box = resolveFrame({ default: { width: 20, height: 10 } }, square)
    expect(box.x).toBe(400)
    expect(box.y).toBe(450)
  })

  it('measures from the safe area when asked, so copy clears a story’s chrome', () => {
    const box = resolveFrame({ default: { ref: 'safe', top: 0 } }, story)
    expect(box.y).toBeCloseTo(1920 * 0.13)
    expect(box.y + box.h).toBeCloseTo(1920 * (1 - 0.18))
  })

  it('takes a percentage of the reference area, not of the shorter side', () => {
    const box = resolveFrame({ default: { top: 0, height: '50%' } }, story)
    expect(box.h).toBe(960)
  })

  it('uses the shape’s own frame, and a tall canvas borrows the portrait one', () => {
    const set = {
      default: { width: 10 },
      portrait: { width: 20 },
      wide: { width: 30 },
    }
    expect(resolveFrame(set, story).w).toBeCloseTo(20 * 10.8)
    expect(resolveFrame(set, square).w).toBe(100)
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

  it('ends a clipped stack in an ellipsis', () => {
    const lines = wrap('aaa bbb ccc ddd eee', 40, 2, measure, font)
    expect(lines).toHaveLength(2)
    expect(lines[1]?.endsWith('…')).toBe(true)
  })
})

describe('layoutText', () => {
  const headline: TextItem = {
    slot: 'headline',
    face: 'display',
    weight: 700,
    size: 10,
    minSize: 5,
    maxLines: 4,
    lineHeight: 1,
    color: 'light',
  }
  const subline: TextItem = {
    ...headline,
    slot: 'subline',
    face: 'body',
    size: 4,
    minSize: 4,
  }
  const options = {
    unit: 10,
    gap: 0,
    align: 'left' as const,
    justify: 'start' as const,
    families: { display: 'D', body: 'B' },
    measure,
  }

  it('keeps the largest size when the copy fits', () => {
    const [laid] = layoutText(
      [headline],
      { headline: 'Short', subline: '', cta: '' },
      { x: 0, y: 0, w: 1000, h: 1000 },
      options,
    )
    expect(laid?.font.size).toBe(100)
  })

  it('shrinks before it cuts, and never below the floor', () => {
    const copy = {
      headline: 'A headline long enough to need several lines here',
      subline: '',
      cta: '',
    }
    const [roomy] = layoutText(
      [headline],
      copy,
      { x: 0, y: 0, w: 600, h: 2000 },
      options,
    )
    const [tight] = layoutText(
      [headline],
      copy,
      { x: 0, y: 0, w: 600, h: 200 },
      options,
    )
    expect(roomy?.font.size).toBe(100)
    expect(tight!.font.size).toBeLessThan(100)
    expect(tight!.font.size).toBeGreaterThanOrEqual(50)
  })

  it('gives up subordinate lines before the headline’s', () => {
    const copy = {
      headline: 'Two words',
      subline: 'and then a very long subline that wraps onto many lines',
      cta: '',
    }
    const laid = layoutText(
      [headline, subline],
      copy,
      { x: 0, y: 0, w: 500, h: 180 },
      options,
    )
    expect(laid[0]?.lines).toEqual(['Two words'])
    expect(laid[1]!.lines.length).toBeLessThan(4)
  })

  it('takes no room for an empty slot, and sits at the foot when justified to the end', () => {
    const laid = layoutText(
      [headline, subline],
      { headline: 'Hi', subline: '  ', cta: '' },
      { x: 0, y: 0, w: 1000, h: 1000 },
      { ...options, justify: 'end' },
    )
    expect(laid).toHaveLength(1)
    expect(laid[0]!.y + laid[0]!.height).toBe(1000)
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

describe('the templates', () => {
  it('put every copy box inside the safe area, in every format', () => {
    for (const template of TEMPLATES) {
      for (const format of FORMATS) {
        const canvas = canvasOf(format)
        for (const layer of template.layers) {
          if (layer.kind !== 'text' && layer.kind !== 'logo') continue
          const box = resolveFrame(layer.frame, canvas)
          const safe = format.safe
          const where = `${template.id}/${layer.id} in ${format.id}`
          expect(box.x, where).toBeGreaterThanOrEqual(
            safe.left * format.width - 0.01,
          )
          expect(box.y, where).toBeGreaterThanOrEqual(
            safe.top * format.height - 0.01,
          )
          expect(box.x + box.w, where).toBeLessThanOrEqual(
            format.width * (1 - safe.right) + 0.01,
          )
          expect(box.y + box.h, where).toBeLessThanOrEqual(
            format.height * (1 - safe.bottom) + 0.01,
          )
          expect(box.w, where).toBeGreaterThan(0)
          expect(box.h, where).toBeGreaterThan(0)
        }
      }
    }
  })
})
