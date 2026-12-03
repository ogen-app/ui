import { describe, expect, it } from 'vitest'
import { locatePosts, seamNeedle } from './threadSeams'

describe('seamNeedle', () => {
  it('takes the first line, without the Markdown the editor draws', () => {
    expect(seamNeedle('**Scheduled threads.** Write one post.')).toBe(
      'Scheduled threads. Write one post.',
    )
    expect(seamNeedle('# A heading\n\nBody')).toBe('A heading')
    expect(seamNeedle('* an item\n* another')).toBe('an item')
    expect(seamNeedle('1. first')).toBe('first')
    expect(seamNeedle('See [the guide](https://x.test/a) now')).toBe(
      'See the guide now',
    )
    expect(seamNeedle('_quiet_ and `code`')).toBe('quiet and code')
  })

  it('skips blank lines before the text', () => {
    expect(seamNeedle('\n\n  Two')).toBe('Two')
  })

  it('stops on a word boundary', () => {
    const needle = seamNeedle(
      'Alt text on every image. Describe it once and it travels everywhere.',
    )
    expect(needle).toBe('Alt text on every image. Describe it once and')
    expect(needle.length).toBeLessThanOrEqual(48)
  })
})

describe('locatePosts', () => {
  const text =
    'We shipped five things.\nScheduled threads. Write one.\nAlt text on every image.'

  it('starts the first post at the first character, whatever it says', () => {
    expect(locatePosts('\n  Hello', ['anything'])).toEqual([3])
  })

  it('finds each post after the one before it', () => {
    expect(
      locatePosts(text, ['', 'Scheduled threads.', 'Alt text on every']),
    ).toEqual([0, 24, 54])
  })

  it('finds an opening inside a paragraph, where a length break cut', () => {
    const one = 'First sentence here. Second sentence starts the next post.'
    expect(locatePosts(one, ['', 'Second sentence starts'])).toEqual([0, 21])
  })

  it('reads a line break and a space alike, and ignores case', () => {
    expect(locatePosts('One\ntwo three', ['', 'TWO three'])).toEqual([0, 4])
    expect(locatePosts('One two\nthree', ['', 'two three'])).toEqual([0, 4])
  })

  it('finds a phrase that recurs in the post it belongs to', () => {
    const repeated = 'Thanks. Thanks. Thanks.'
    expect(locatePosts(repeated, ['', 'Thanks.', 'Thanks.'])).toEqual([
      0, 8, 16,
    ])
  })

  it('leaves out a post it cannot find, and keeps looking for the rest', () => {
    expect(locatePosts(text, ['', 'gone since', 'Alt text'])).toEqual([
      0,
      null,
      54,
    ])
  })

  it('finds nothing in an empty body', () => {
    expect(locatePosts('   ', ['', 'x'])).toEqual([null, null])
  })

  it('counts emoji the way the text does', () => {
    // Indexes into the string as JavaScript holds it, which is what the
    // plugin's position map is built over.
    expect(locatePosts('😀 one\ntwo', ['', 'two'])).toEqual([0, 7])
  })
})
