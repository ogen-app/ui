import { describe, expect, it } from 'vitest'
import { FEED_RANGES, fitAspect, frameAspect } from './frames.ts'

describe('frameAspect', () => {
  it('gives the vertical formats a 9:16 frame', () => {
    expect(frameAspect('reel', 1)).toBeCloseTo(9 / 16)
    expect(frameAspect('short', 16 / 9)).toBeCloseTo(9 / 16)
    expect(frameAspect('story', 1)).toBeCloseTo(9 / 16)
  })

  it('leaves every other post type on the feed default', () => {
    expect(frameAspect('image-post', 1)).toBe(1)
    expect(frameAspect('video', 1.91)).toBe(1.91)
    // Before a type is picked there is no post type at all.
    expect(frameAspect('', 1.91)).toBe(1.91)
  })

  // Facebook draws a lone image at its own shape, and a vertical override has
  // to be able to say "no shape" rather than defaulting to something square.
  it('passes an absent default through untouched', () => {
    expect(frameAspect('image-post')).toBeUndefined()
    expect(frameAspect('reel')).toBeCloseTo(9 / 16)
  })
})

describe('fitAspect', () => {
  const range = FEED_RANGES.instagram

  it('keeps a shape the feed allows', () => {
    expect(fitAspect(1, range)).toBe(1)
    expect(fitAspect(4 / 5, range)).toBeCloseTo(4 / 5)
    expect(fitAspect(16 / 9, range)).toBeCloseTo(16 / 9)
  })

  // The bug this exists for: a 4:5 portrait drawn square lost its top and
  // bottom, and a 2:3 one is cropped to 4:5, not to a square.
  it('crops a taller or wider file to the nearer end of the range', () => {
    expect(fitAspect(2 / 3, range)).toBeCloseTo(4 / 5)
    expect(fitAspect(9 / 16, range)).toBeCloseTo(4 / 5)
    expect(fitAspect(3, range)).toBe(1.91)
  })

  it('says nothing about a file it has not measured', () => {
    expect(fitAspect(undefined, range)).toBeUndefined()
    expect(fitAspect(0, range)).toBeUndefined()
    expect(fitAspect(Number.NaN, range)).toBeUndefined()
  })
})
