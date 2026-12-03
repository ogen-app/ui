import { describe, expect, it } from 'vitest'
import {
  DIVIDER_MARK,
  locatePosts,
  seamNeedle,
  type PostToFind,
} from './threadSeams'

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

/** Posts that each end where the server cut for length. */
const auto = (...needles: string[]): PostToFind[] =>
  needles.map((needle, i) => ({ needle, after: i === 0 ? 'start' : 'auto' }))

/** Posts that each end at the author's divider. */
const divided = (...needles: string[]): PostToFind[] =>
  needles.map((needle, i) => ({
    needle,
    after: i === 0 ? 'start' : 'divider',
  }))

const D = DIVIDER_MARK

describe('locatePosts', () => {
  const text =
    'We shipped five things.\nScheduled threads. Write one.\nAlt text on every image.'

  it('starts the first post at the first character, whatever it says', () => {
    expect(locatePosts('\n  Hello', auto('anything'))).toEqual([3])
  })

  it('finds each post after the one before it', () => {
    expect(
      locatePosts(text, auto('', 'Scheduled threads.', 'Alt text on every')),
    ).toEqual([0, 24, 54])
  })

  it('finds an opening inside a paragraph, where a length break cut', () => {
    const one = 'First sentence here. Second sentence starts the next post.'
    expect(locatePosts(one, auto('', 'Second sentence starts'))).toEqual([
      0, 21,
    ])
  })

  it('reads a line break and a space alike, and ignores case', () => {
    expect(locatePosts('One\ntwo three', auto('', 'TWO three'))).toEqual([0, 4])
    expect(locatePosts('One two\nthree', auto('', 'two three'))).toEqual([0, 4])
  })

  it('keeps its place when lowercasing changes the length', () => {
    // "İ" lowercases to two characters; the index must still be the text's.
    expect(locatePosts('İ\nTwo', auto('', 'Two'))).toEqual([0, 2])
  })

  it('finds a phrase that recurs in the post it belongs to', () => {
    const repeated = 'Thanks. Thanks. Thanks.'
    expect(locatePosts(repeated, auto('', 'Thanks.', 'Thanks.'))).toEqual([
      0, 8, 16,
    ])
  })

  it('never finds a post on the wrong side of a divider', () => {
    // "Next step." is in post 1 too; post 2 starts past the divider.
    const body = `Intro. Next step.\n${D}\nNext step.`
    expect(locatePosts(body, divided('', 'Next step.'))).toEqual([0, 20])
  })

  it('never finds a length break across a divider', () => {
    // Post 2 was cut for length from post 1's stretch, so it cannot be past
    // the author's divider; post 3 is.
    const body = `One. Two here.\n${D}\nTwo here.`
    expect(
      locatePosts(body, [
        { needle: '', after: 'start' },
        { needle: 'Two here.', after: 'auto' },
        { needle: 'Two here.', after: 'divider' },
      ]),
    ).toEqual([0, 5, 17])
  })

  it('takes two dividers in a row as one break', () => {
    const body = `One.\n${D}\n${D}\nTwo.`
    expect(locatePosts(body, divided('', 'Two.'))).toEqual([0, 9])
  })

  it('leaves out a post it cannot find, and keeps looking for the rest', () => {
    expect(locatePosts(text, auto('', 'gone since', 'Alt text'))).toEqual([
      0,
      null,
      54,
    ])
    // Unfound, a divider post still owns its divider.
    const body = `One.\n${D}\nGone.\n${D}\nThree.`
    expect(locatePosts(body, divided('', 'Edited', 'Three.'))).toEqual([
      0,
      null,
      15,
    ])
  })

  it('finds nothing in an empty body', () => {
    expect(locatePosts('   ', auto('', 'x'))).toEqual([null, null])
  })

  it('counts emoji the way the text does', () => {
    // Indexes into the string as JavaScript holds it, which is what the
    // plugin's position map is built over.
    expect(locatePosts('😀 one\ntwo', auto('', 'two'))).toEqual([0, 7])
  })
})
