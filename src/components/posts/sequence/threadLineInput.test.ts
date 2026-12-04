import { describe, expect, it } from 'vitest'
import { i18next } from '@/i18n'
import type { ThreadPlan, ThreadPost } from '@/lib/threadSequence'
import type { PostAttachment } from '@/types/attachments'
import { threadLineInput, threadLineWords } from './threadLineInput'

/**
 * The thread line's input off a plan (CON-584): one entry per post the server
 * split the body into, worded from the catalogue.
 */

const t = i18next.t.bind(i18next)

function post(
  i: number,
  over: Partial<ThreadPost<PostAttachment>> = {},
): ThreadPost<PostAttachment> {
  return {
    position: i + 1,
    text: `Post ${i}`,
    count: 6,
    source: `Post ${i} words`,
    endsWith: 'divider',
    runt: false,
    attachments: [],
    images: 0,
    videos: 0,
    issues: [],
    ...over,
  }
}

function plan(
  posts: ThreadPost<PostAttachment>[],
  over: Partial<ThreadPlan<PostAttachment>> = {},
): ThreadPlan<PostAttachment> {
  return {
    posts,
    state: 'ready',
    rule: 'divider',
    charLimit: 280,
    pending: false,
    outdated: false,
    maxPosts: 25,
    overflowed: false,
    singular: posts.length === 1,
    ...over,
  }
}

const words = threadLineWords(t)

describe('threadLineInput', () => {
  it('draws nothing until the server has answered', () => {
    expect(
      threadLineInput(plan([], { state: 'pending' }), words, t, {
        stale: false,
        locked: false,
      }),
    ).toBeNull()
  })

  it('draws a thread of one: it is where a thread starts', () => {
    const input = threadLineInput(plan([post(0)]), words, t, {
      stale: false,
      locked: false,
    })
    expect(input?.posts).toHaveLength(1)
    expect(input?.posts[0].kind).toBe('start')
  })

  it('says why each post starts where it does', () => {
    const input = threadLineInput(
      plan([post(0, { endsWith: 'auto' }), post(1), post(2)]),
      words,
      t,
      { stale: false, locked: false },
    )!
    expect(input.posts.map((p) => p.kind)).toEqual(['start', 'auto', 'divider'])
    expect(input.posts[1].tailBefore).toBe('Post 0 words')
    expect(input.posts[2].tailBefore).toBeUndefined()
  })

  it('takes the verdict from the server and the overrun from its count', () => {
    const input = threadLineInput(
      plan([post(0), post(1, { count: 325, issues: ['too-long'] })]),
      words,
      t,
      { stale: false, locked: false },
    )!
    expect(input.posts[0]).toMatchObject({ warn: false, overBy: 0 })
    expect(input.posts[1]).toMatchObject({ warn: true, overBy: 45 })
  })

  it('words what a post carries and how it counts', () => {
    const input = threadLineInput(
      plan([post(0, { images: 2, videos: 1 })]),
      words,
      t,
      { stale: true, locked: true },
    )!
    expect(input.posts[0].media).toEqual(['2 images', '1 video'])
    expect(input).toMatchObject({ stale: true, locked: true, limit: 280 })
    expect(words.count(114, 280)).toBe('114 / 280')
    expect(words.over(45)).toBe('45 over the limit.')
    expect(words.splitAfter('without you knowing.')).toBe(
      'Split after “…without you knowing.”',
    )
    expect(words.aria(2, 3, 114, 280)).toBe(
      'Post 2 of 3, 114 of 280 characters',
    )
    expect(words.aria(4, 4, null, 280)).toBe('Post 4 of 4')
  })
})
