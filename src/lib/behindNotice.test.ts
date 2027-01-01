import { afterAll, describe, expect, it } from 'vitest'
import { i18next, loadLocaleResources } from '@/i18n'
import { behindBody, thisPost, whatChanged } from './behindNotice'

const t = i18next.t.bind(i18next)
const run = (before: string[], after: string[], paragraph: number | null) => ({
  before,
  after,
  paragraph,
})

describe('what changed in the original (CON-674)', () => {
  it('names one paragraph by its ordinal, up to the fifth', () => {
    expect(whatChanged(t, [run([], ['x'], 2)])).toBe(
      'the second paragraph is new',
    )
    expect(whatChanged(t, [run(['a'], ['b'], 5)])).toBe(
      'the fifth paragraph changed',
    )
  })

  it('numbers a paragraph past the fifth', () => {
    expect(whatChanged(t, [run([], ['x'], 7)])).toBe('paragraph 7 is new')
    expect(whatChanged(t, [run(['a'], ['b'], 7)])).toBe('paragraph 7 changed')
  })

  it('says a removal, and counts several changes', () => {
    expect(whatChanged(t, [run(['a'], [], null)])).toBe(
      'a paragraph was removed',
    )
    expect(whatChanged(t, [run(['a'], ['b'], 1), run([], ['c'], 3)])).toBe(
      '2 paragraphs changed',
    )
  })

  it('says nothing it can’t place', () => {
    expect(whatChanged(t, [])).toBeNull()
    expect(whatChanged(t, [run(['a'], ['b'], null)])).toBeNull()
  })
})

describe('the post that still says the old thing', () => {
  it('names it by platform and type, and a type it has no word for as a post', () => {
    expect(thisPost(t, 'X', 'thread')).toBe('This X thread')
    expect(thisPost(t, 'Instagram', 'carousel')).toBe('This Instagram carousel')
    expect(thisPost(t, 'Facebook', 'text-post')).toBe('This Facebook text post')
    expect(thisPost(t, 'X', '')).toBe('This X post')
  })
})

describe('the sentence', () => {
  const base = {
    meId: 'me',
    platform: 'LinkedIn',
    date: '12 Dec',
    self: 'This X thread',
  }

  it('leaves the clause out, colon and all, with no diff', () => {
    expect(behindBody(t, { ...base, diff: undefined })).toBe(
      'The LinkedIn post was edited on 12 Dec. This X thread still says the old thing.',
    )
  })

  it('says nobody when nobody is known', () => {
    expect(
      behindBody(t, {
        ...base,
        diff: { changes: [run([], ['x'], 2)], changed_by: null },
      }),
    ).toBe(
      'The LinkedIn post was edited on 12 Dec: the second paragraph is new. This X thread still says the old thing.',
    )
  })
})

describe('in Ukrainian', () => {
  afterAll(async () => {
    await i18next.changeLanguage('en')
  })

  it('agrees the ordinal and the type with their nouns', async () => {
    await loadLocaleResources('uk')
    await i18next.changeLanguage('uk')
    expect(
      behindBody(t, {
        meId: 'me',
        platform: 'LinkedIn',
        date: '12 груд.',
        self: thisPost(t, 'X', 'thread'),
        diff: {
          changes: [run([], ['x'], 2)],
          changed_by: { id: 'me', name: 'Марта' },
        },
      }),
    ).toBe(
      'Ви змінили допис у LinkedIn 12 груд.: другий абзац — новий. Цей тред у X досі каже старе.',
    )
  })
})
