import { describe, expect, it } from 'vitest'
import { ApiError } from '@/services/api/errors'
import {
  copyType,
  duplicateTargets,
  refusedThreadCap,
  splitOffer,
  type SplitOfferInput,
} from './threadSplit'

/**
 * "Split into a thread" (CON-558): offered to a long post on a platform that
 * takes threads, and nowhere else; counted by the server's own split.
 */

function input(over: Partial<SplitOfferInput> = {}): SplitOfferInput {
  return {
    locked: false,
    sequence: false,
    storedType: 'text-post',
    threadAvailable: true,
    length: 906,
    limit: 500,
    preview: undefined,
    refusedMax: null,
    ...over,
  }
}

describe('splitOffer', () => {
  it('offers the split to a long post, counted once the preview answers', () => {
    expect(splitOffer(input())).toEqual({
      state: 'split',
      length: 906,
      limit: 500,
      posts: null,
    })
    expect(splitOffer(input({ preview: { posts: 3, max: 25 } }))).toEqual({
      state: 'split',
      length: 906,
      limit: 500,
      posts: 3,
    })
  })

  it.each([
    ['a post that fits', { length: 500 }],
    ['a platform without threads', { threadAvailable: false }],
    ['a scheduled or published post', { locked: true }],
    ['a thread', { sequence: true }],
    ['an automatic post', { storedType: '' }],
    ['a platform with no limit', { limit: null }],
    ['a limit still loading', { limit: undefined }],
  ])('offers nothing on %s', (_name, over) => {
    expect(splitOffer(input(over))).toBeNull()
  })

  it('offers only the rewrite over the cap, from the preview or a refusal', () => {
    expect(splitOffer(input({ preview: { posts: 26, max: 25 } }))).toEqual({
      state: 'rewriteOnly',
      length: 906,
      limit: 500,
      max: 25,
    })
    // The refusal is the server's word, and outranks a preview behind it.
    expect(
      splitOffer(input({ preview: { posts: 3, max: 25 }, refusedMax: 20 })),
    ).toMatchObject({ state: 'rewriteOnly', max: 20 })
  })
})

describe('refusedThreadCap', () => {
  it('reads the cap off a thread_too_long refusal', () => {
    const error = new ApiError(422, 'too long', 'thread_too_long', {
      posts: 30,
      max_posts: 25,
    })
    expect(refusedThreadCap(error)).toBe(25)
  })

  it('is null for any other failure', () => {
    expect(refusedThreadCap(new ApiError(409, 'locked', 'post_locked'))).toBe(
      null,
    )
    expect(refusedThreadCap(new Error('network'))).toBe(null)
  })
})

describe('duplicateTargets', () => {
  const limits: Record<string, number | null> = {
    fb: 63206,
    x: 280,
    th: 500,
  }
  const types: Record<string, string[]> = {
    fb: ['text-post', 'image-post', 'video'],
    x: ['text-post', 'thread'],
    th: ['text-post', 'thread'],
  }
  const base = {
    sourcePlatformId: 'fb',
    sourceType: 'text-post',
    campaignPlatformIds: ['x', 'fb', 'th'],
    length: 906,
    takesThread: (id: string) => id === 'x' || id === 'th',
    singleLimit: (id: string) => limits[id] ?? null,
    typesOf: (id: string) => types[id] ?? [],
  }

  it('lists the source first, and splits a long body onto X and Threads', () => {
    expect(duplicateTargets(base)).toEqual([
      { platformId: 'fb', postType: 'text-post', splits: false },
      { platformId: 'x', postType: 'thread', splits: true },
      { platformId: 'th', postType: 'thread', splits: true },
    ])
  })

  it('copies a body that fits as it is', () => {
    expect(duplicateTargets({ ...base, length: 400 })).toEqual([
      { platformId: 'fb', postType: 'text-post', splits: false },
      { platformId: 'x', postType: 'thread', splits: true },
      { platformId: 'th', postType: 'text-post', splits: false },
    ])
  })

  it('keeps a thread a thread wherever threads are taken', () => {
    expect(
      duplicateTargets({
        ...base,
        sourcePlatformId: 'x',
        sourceType: 'thread',
      }),
    ).toEqual([
      { platformId: 'x', postType: 'thread', splits: false },
      { platformId: 'fb', postType: 'text-post', splits: false },
      { platformId: 'th', postType: 'thread', splits: false },
    ])
  })

  it('leaves the type to the server while the platform’s types are unknown', () => {
    expect(
      duplicateTargets({ ...base, length: 400, typesOf: () => [] })[0],
    ).toEqual({ platformId: 'fb', postType: '', splits: false })
  })
})

/** Pinned to ogen's `copyType` (usecase/post_actions/adapt, CON-674). */
describe('copyType', () => {
  it('makes a long text post an X thread', () => {
    expect(
      copyType({
        sourceType: 'text-post',
        takesThread: true,
        tooLong: true,
        types: ['text-post', 'thread'],
      }),
    ).toBe('thread')
  })

  it('makes a LinkedIn text post an Instagram carousel', () => {
    expect(
      copyType({
        sourceType: 'text-post',
        takesThread: false,
        tooLong: false,
        types: ['story', 'reel', 'carousel', 'image-post', 'video'],
      }),
    ).toBe('carousel')
  })

  it('makes a post an image pin on Pinterest', () => {
    expect(
      copyType({
        sourceType: 'text-post',
        takesThread: false,
        tooLong: false,
        types: ['video', 'image-post'],
      }),
    ).toBe('image-post')
  })

  it('keeps the original’s type where the platform has it, and never a thread where it isn’t taken', () => {
    expect(
      copyType({
        sourceType: 'carousel',
        takesThread: false,
        tooLong: true,
        types: ['text-post', 'carousel', 'thread'],
      }),
    ).toBe('carousel')
    expect(
      copyType({
        sourceType: 'thread',
        takesThread: false,
        tooLong: false,
        types: ['text-post', 'thread'],
      }),
    ).toBe('text-post')
  })
})
