import { describe, expect, it } from 'vitest'
import i18next from 'i18next'
import {
  calendarDaysBetween,
  describeShift,
  landing,
  moveQuestionFor,
  planMove,
  skippedByReason,
} from './pieceMove'
import type { PieceMember, PieceSummary, Post, PostStatus } from '@/types/posts'

const t = i18next.t.bind(i18next)

function member(
  post_id: string,
  status: PostStatus,
  scheduled_at: string | null = '2026-12-16T10:00:00Z',
): PieceMember {
  return {
    post_id,
    platform_id: post_id,
    social_account_id: '',
    post_type: 'text-post',
    status,
    scheduled_at,
  }
}

function piece(members: PieceMember[]): PieceSummary {
  return {
    id: 'pc1',
    original_post_id: 'li',
    is_original: true,
    size: members.length,
    ready: 0,
    members,
  }
}

describe('calendarDaysBetween', () => {
  it('counts calendar days, either way', () => {
    expect(
      calendarDaysBetween(
        new Date(2026, 11, 15, 9),
        new Date(2026, 11, 16, 23),
      ),
    ).toBe(1)
    expect(
      calendarDaysBetween(
        new Date(2026, 11, 15, 23),
        new Date(2026, 11, 12, 1),
      ),
    ).toBe(-3)
    expect(
      calendarDaysBetween(new Date(2026, 11, 15), new Date(2026, 11, 15, 22)),
    ).toBe(0)
  })

  it('counts a day across a clock change as one day', () => {
    // 29 March 2026 is 23 hours long in most of Europe; 25 October, 25.
    expect(
      calendarDaysBetween(new Date(2026, 2, 28, 12), new Date(2026, 2, 29, 12)),
    ).toBe(1)
    expect(
      calendarDaysBetween(new Date(2026, 9, 24, 12), new Date(2026, 9, 26, 12)),
    ).toBe(2)
  })
})

describe('landing', () => {
  it('keeps the wall-clock time', () => {
    const from = new Date(2026, 11, 14, 16, 30).toISOString()
    const to = landing(from, 3)
    expect([to.getDate(), to.getHours(), to.getMinutes()]).toEqual([17, 16, 30])
  })
})

describe('planMove', () => {
  it('moves what a single date change would move, and leaves the original out', () => {
    const plan = planMove(
      piece([
        member('li', 'ready_for_publish'),
        member('fb', 'published'),
        member('th', 'scheduled'),
        member('x', 'draft'),
        member('ig', 'scheduled_for_manual_publishing'),
        member('tt', 'failed'),
        member('pl', 'planned'),
      ]),
      'li',
    )
    expect(plan.moves.map((m) => m.post_id)).toEqual(['x', 'ig', 'tt', 'pl'])
    expect(plan.stays.map((m) => m.post_id)).toEqual(['fb', 'th'])
  })

  it('leaves undated adaptations out of the question', () => {
    const plan = planMove(
      piece([member('li', 'draft'), member('fb', 'draft', null)]),
      'li',
    )
    expect(plan).toEqual({ moves: [], stays: [] })
  })
})

describe('the answer in words', () => {
  it('counts what moved', () => {
    expect(describeShift(t, { moved: ['a', 'b', 'c', 'd'], skipped: [] })).toBe(
      'Moved 4 adaptations',
    )
    expect(describeShift(t, { moved: ['a'], skipped: [] })).toBe(
      'Moved 1 adaptation',
    )
  })

  it("says what the server skipped, in the bulk edits' words", () => {
    expect(
      describeShift(t, {
        moved: ['a', 'b'],
        skipped: [
          { post_id: 'fb', reason: 'published' },
          { post_id: 'th', reason: 'scheduled' },
        ],
      }),
    ).toBe('Moved 2 adaptations · 1 already published and 1 already scheduled')
  })

  it('leaves out the undated posts nobody asked to move', () => {
    expect(skippedByReason([{ post_id: 'u', reason: 'unscheduled' }])).toEqual(
      [],
    )
  })

  it('groups the posts a plan says stay', () => {
    expect(
      skippedByReason([member('fb', 'published'), member('th', 'scheduled')]),
    ).toEqual([
      { reason: 'published', count: 1 },
      { reason: 'scheduled', count: 1 },
    ])
  })
})

describe('moveQuestionFor', () => {
  const TUE = new Date(2026, 11, 15, 9)
  const WED = new Date(2026, 11, 16, 9)
  const original = (overrides: Partial<PieceSummary> = {}): Post =>
    ({
      id: 'li',
      piece: {
        ...piece([member('li', 'ready_for_publish'), member('x', 'draft')]),
        ...overrides,
      },
    }) as Post

  it('asks after an original moves from one day to another', () => {
    const q = moveQuestionFor(
      { ...original(), status: 'failed' } as Post,
      TUE,
      WED,
    )
    // Where it came from and how it stood, for the dialog's sentence.
    expect(q).toMatchObject({
      pieceId: 'pc1',
      days: 1,
      from: TUE,
      fromStatus: 'failed',
    })
    expect(q?.plan.moves.map((m) => m.post_id)).toEqual(['x'])
  })

  it('never asks for an adaptation, a stand-in carrier included', () => {
    expect(
      moveQuestionFor(original({ is_original: false }), TUE, WED),
    ).toBeNull()
  })

  it('never asks for a post dragged in from Not scheduled', () => {
    expect(moveQuestionFor(original(), null, WED)).toBeNull()
  })

  it('never asks for a post in no message', () => {
    expect(
      moveQuestionFor({ id: 'li', piece: null } as Post, TUE, WED),
    ).toBeNull()
  })

  it('has nothing to ask when no adaptation has a date', () => {
    const p = original({
      members: [member('li', 'draft'), member('x', 'draft', null)],
    })
    expect(moveQuestionFor(p, TUE, WED)).toBeNull()
  })
})
