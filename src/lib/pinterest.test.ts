import { describe, expect, it } from 'vitest'
import type { Campaign } from '@/types/campaigns'
import type { PinterestBoard } from '@/types/integrations'
import type { Post } from '@/types/posts'
import {
  boardGroups,
  campaignSlug,
  cleanCampaignOptions,
  coverFrames,
  fitPinCrop,
  isPinShape,
  isShortLink,
  largestPinCrop,
  linkProblem,
  normalizeLink,
  resolvePinBoard,
  setPinBoard,
  setPinOption,
  taggedLink,
} from './pinterest'

function board(over: Partial<PinterestBoard>): PinterestBoard {
  return {
    id: 'b1',
    name: 'Recipes',
    description: '',
    privacy: 'public',
    url: '',
    isDefault: false,
    lastUsedAt: null,
    ...over,
  }
}

const BOARDS = [
  board({ id: 'recipes', name: 'Recipes', isDefault: true }),
  board({ id: 'kitchen', name: 'Kitchen ideas' }),
]

function campaign(
  defaults?: Record<string, string>,
): Pick<Campaign, 'target_platforms'> {
  return {
    target_platforms: [
      {
        id: 'pin',
        post_types: [],
        options: defaults ? { default_boards: defaults } : undefined,
      },
    ],
  }
}

describe('resolvePinBoard', () => {
  it('takes the post’s board first', () => {
    const r = resolvePinBoard(
      { platform_options: { pinterest: { board_id: 'kitchen' } } },
      campaign({ acc: 'recipes' }),
      'pin',
      'acc',
      BOARDS,
    )
    expect(r).toMatchObject({ id: 'kitchen', source: 'post', missing: false })
  })

  it('then the campaign’s default for the account, then the account’s', () => {
    expect(
      resolvePinBoard({}, campaign({ acc: 'kitchen' }), 'pin', 'acc', BOARDS),
    ).toMatchObject({ id: 'kitchen', source: 'campaign' })
    expect(
      resolvePinBoard({}, campaign({ other: 'kitchen' }), 'pin', 'acc', BOARDS),
    ).toMatchObject({ id: 'recipes', source: 'account', name: 'Recipes' })
  })

  it('calls a named board missing only once the list is in', () => {
    const post = {
      platform_options: {
        pinterest: { board_id: 'gone', board_name: 'Grill' },
      },
    }
    expect(resolvePinBoard(post, null, 'pin', 'acc', BOARDS)).toMatchObject({
      missing: true,
      name: 'Grill',
    })
    expect(resolvePinBoard(post, null, 'pin', 'acc', undefined)).toMatchObject({
      missing: false,
      name: 'Grill',
    })
  })

  it('has nothing when the account has no default', () => {
    const r = resolvePinBoard({}, null, 'pin', 'acc', [board({ id: 'x' })])
    expect(r).toMatchObject({ id: null, source: null, missing: false })
  })
})

describe('setPinOption / setPinBoard', () => {
  it('keeps the other options and drops the pin block once empty', () => {
    const d = {
      platform_options: { link_preview: false },
    } as unknown as Post
    setPinBoard(d, { id: 'b', name: 'B' })
    expect(d.platform_options).toEqual({
      link_preview: false,
      pinterest: { board_id: 'b', board_name: 'B' },
    })
    setPinBoard(d, null)
    expect(d.platform_options).toEqual({ link_preview: false })
    setPinOption(d, 'is_ai_generated', true)
    expect(d.platform_options?.pinterest).toEqual({ is_ai_generated: true })
  })
})

describe('cleanCampaignOptions', () => {
  it('drops cleared boards and an empty link, then the block', () => {
    expect(
      cleanCampaignOptions({
        default_boards: { k1: 'spring', h1: '' },
        default_link: '  https://ogen.app/spring ',
      }),
    ).toEqual({
      default_boards: { k1: 'spring' },
      default_link: 'https://ogen.app/spring',
    })
    expect(
      cleanCampaignOptions({ default_boards: { k1: '' }, default_link: ' ' }),
    ).toBeUndefined()
    expect(cleanCampaignOptions(undefined)).toBeUndefined()
  })
})

describe('boardGroups', () => {
  it('puts recently used boards first and leaves them out of All', () => {
    const boards = [
      board({ id: 'a', name: 'Zebra', lastUsedAt: '2026-12-01T00:00:00Z' }),
      board({ id: 'b', name: 'Apple' }),
      board({ id: 'c', name: 'Mango', lastUsedAt: '2026-12-08T00:00:00Z' }),
    ]
    const { recent, all } = boardGroups(boards, '')
    expect(recent.map((b) => b.id)).toEqual(['c', 'a'])
    expect(all.map((b) => b.id)).toEqual(['b'])
    expect(boardGroups(boards, 'app').all.map((b) => b.id)).toEqual(['b'])
  })
})

describe('destination links', () => {
  it('mirrors the server’s checks', () => {
    expect(linkProblem('')).toBeNull()
    expect(linkProblem('not a url')).toBe('invalid_link')
    expect(linkProblem('http://ogen.app/a')).toBe('link_not_https')
    expect(linkProblem('https://bit.ly/x')).toBe('link_shortened')
    expect(linkProblem('https://www.tinyurl.com/x')).toBe('link_shortened')
    expect(linkProblem('https://ogen.app/recipes')).toBeNull()
    expect(isShortLink('https://ogen.app')).toBe(false)
  })

  it('tags a link as the submit worker does, keeping its own parameters', () => {
    expect(taggedLink('https://ogen.app/a', 'Spring Recipes 2027!')).toBe(
      'https://ogen.app/a?utm_campaign=spring-recipes-2027&utm_medium=social&utm_source=pinterest',
    )
    expect(
      taggedLink('https://ogen.app/a?utm_source=news', 'Launch'),
    ).toContain('utm_source=news')
    expect(campaignSlug('  Été — 2027 ')).toBe('été-2027')
  })

  it('normalises links the way the advice compares them', () => {
    expect(
      normalizeLink('https://WWW.Ogen.app/recipes/?utm_source=x#top'),
    ).toBe('https://ogen.app/recipes')
    expect(normalizeLink('https://ogen.app/a?b=1&utm_medium=s')).toBe(
      'https://ogen.app/a?b=1',
    )
  })
})

describe('the 2:3 shape', () => {
  it('tells a 2:3 picture from a square one', () => {
    expect(isPinShape(1000, 1500)).toBe(true)
    expect(isPinShape(1080, 1080)).toBe(false)
    expect(isPinShape(0, 0)).toBe(true)
  })

  it('crops the largest centred 2:3 out of an image', () => {
    expect(largestPinCrop(1080, 1080)).toEqual({
      x: 180,
      y: 0,
      width: 720,
      height: 1080,
    })
    expect(largestPinCrop(1000, 2000)).toEqual({
      x: 0,
      y: 250,
      width: 1000,
      height: 1500,
    })
  })

  it('keeps a moved or resized frame 2:3 and inside the image', () => {
    const r = fitPinCrop({ x: 900, y: -40, width: 2000, height: 1 }, 1080, 1080)
    expect(r).toEqual({ x: 360, y: 0, width: 720, height: 1080 })
    expect(r.width / r.height).toBeCloseTo(2 / 3, 2)
  })
})

describe('coverFrames', () => {
  it('spreads five frames from the start to a second before the end', () => {
    expect(coverFrames(41000)).toEqual([0, 10000, 20000, 30000, 40000])
    expect(coverFrames(0)).toEqual([0])
  })
})
