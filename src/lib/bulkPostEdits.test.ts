import { describe, expect, it } from 'vitest'
import { i18next } from '@/i18n'
import type { PieceSummary, Post, PostStatus } from '@/types/posts'
import { toLocalParts } from './postSchedule.ts'
import {
  describeResult,
  handsOverOriginal,
  planClearDate,
  planDelete,
  planSetDate,
  planSetTime,
  planUnlink,
  unlinkRuns,
} from './bulkPostEdits.ts'

function post(
  id: string,
  status: PostStatus,
  scheduled_at: string | null,
): Post {
  return {
    id,
    campaign_id: 'c1',
    platform_id: 'p1',
    platform_post_type: 'text-post',
    social_account_id: '',
    title: id,
    content: '',
    thread_segments: [],
    media_urls: [],
    scheduled_at,
    published_at: null,
    published_url: '',
    brand_voice_id: null,
    brand_audience_id: null,
    first_comment: '',
    first_comment_delay_minutes: 0,
    first_comment_status: null,
    content_format: null,
    grounding_mode: null,
    status,
    cta_type: '' as Post['cta_type'],
    cta_url: '',
    target_audience_notes: '',
    used_asset_ids: [],
    campaign_type_phase_id: null,
    created_by: '',
    created_at: '',
    updated_at: '',
    campaign: null,
    platform: null,
    used_assets: [],
    campaign_type_phase: null,
  }
}

/** Local-midnight-safe ISO for a day at a given time, as the app builds them. */
function at(dateStr: string, timeStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number)
  const [hh, mm] = timeStr.split(':').map(Number)
  return new Date(y, m - 1, d, hh, mm, 0, 0).toISOString()
}

describe('planSetDate', () => {
  it('leaves a post already there alone, as the server spells the time', () => {
    const there = at('2026-08-01', '09:00').replace('.000Z', 'Z')
    const plan = planSetDate([post('a', 'draft', there)], '2026-08-01')
    expect(plan.changes).toEqual([])
  })

  it('moves the day and keeps each post’s own time', () => {
    const plan = planSetDate(
      [
        post('a', 'draft', at('2026-08-10', '14:30')),
        post('b', 'draft', at('2026-08-11', '07:05')),
      ],
      '2026-09-01',
    )
    expect(plan.changes).toHaveLength(2)
    expect(toLocalParts(plan.changes[0].scheduled_at)).toEqual({
      dateStr: '2026-09-01',
      timeStr: '14:30',
    })
    expect(toLocalParts(plan.changes[1].scheduled_at)).toEqual({
      dateStr: '2026-09-01',
      timeStr: '07:05',
    })
  })

  it('gives an unscheduled post the default hour rather than midnight', () => {
    const plan = planSetDate([post('a', 'draft', null)], '2026-09-01')
    expect(toLocalParts(plan.changes[0].scheduled_at).timeStr).toBe('09:00')
  })

  // The one that matters: a scheduled post's date belongs to the Zernio
  // submission, so rewriting it here would move the shown date and nothing else.
  it('refuses scheduled and published posts, and says which', () => {
    const plan = planSetDate(
      [
        post('a', 'draft', null),
        post('b', 'scheduled', at('2026-08-10', '09:00')),
        post('c', 'published', at('2026-08-01', '09:00')),
      ],
      '2026-09-01',
    )
    expect(plan.changes.map((c) => c.post.id)).toEqual(['a'])
    expect(plan.skipped).toEqual(
      expect.arrayContaining([
        { count: 1, reason: 'scheduled' },
        { count: 1, reason: 'published' },
      ]),
    )
  })

  it('leaves out posts that are already on that date', () => {
    const plan = planSetDate(
      [post('a', 'draft', at('2026-09-01', '09:00'))],
      '2026-09-01',
    )
    expect(plan.changes).toHaveLength(0)
    expect(plan.skipped).toEqual([])
  })
})

describe('planSetTime', () => {
  it('moves the time and keeps the day', () => {
    const plan = planSetTime(
      [post('a', 'draft', at('2026-08-10', '14:30'))],
      '08:15',
    )
    expect(toLocalParts(plan.changes[0].scheduled_at)).toEqual({
      dateStr: '2026-08-10',
      timeStr: '08:15',
    })
  })

  // Setting a time must not schedule something that wasn't scheduled — that's
  // a different, much larger action than the one the user asked for.
  it('skips posts with no date instead of inventing one', () => {
    const plan = planSetTime([post('a', 'draft', null)], '08:15')
    expect(plan.changes).toHaveLength(0)
    expect(plan.skipped).toEqual([{ count: 1, reason: 'undated' }])
  })
})

describe('planClearDate', () => {
  it('clears editable posts and leaves scheduled ones alone', () => {
    const plan = planClearDate([
      post('a', 'draft', at('2026-08-10', '09:00')),
      post('b', 'scheduled', at('2026-08-10', '09:00')),
    ])
    expect(plan.changes).toEqual([
      expect.objectContaining({ scheduled_at: null }),
    ])
    expect(plan.changes[0].post.id).toBe('a')
    expect(plan.skipped).toEqual([{ count: 1, reason: 'scheduled' }])
  })

  it('ignores posts that have no date to clear', () => {
    expect(planClearDate([post('a', 'draft', null)]).changes).toHaveLength(0)
  })
})

describe('planDelete', () => {
  it('splits deletable posts from the rest', () => {
    const { deletable, blocked } = planDelete([
      post('a', 'draft', null),
      post('b', 'failed', null),
      post('c', 'scheduled', null),
      post('d', 'published', null),
    ])
    expect(deletable.map((p) => p.id)).toEqual(['a', 'b'])
    expect(blocked).toBe(2)
  })
})

describe('describeResult', () => {
  it('reads as one line covering both halves', () => {
    expect(
      describeResult(i18next.t, 3, [{ count: 2, reason: 'scheduled' }]),
    ).toBe('3 posts updated · 2 already scheduled')
  })

  it('says nothing about skips when there were none', () => {
    expect(describeResult(i18next.t, 1, [])).toBe('1 post updated')
  })
})

describe('Unlink (CON-640)', () => {
  /** `id` in message `pieceId`, whose posts are `members`, the first the original. */
  function linked(id: string, pieceId: string, members: string[]): Post {
    const piece: PieceSummary = {
      id: pieceId,
      original_post_id: members[0],
      is_original: id === members[0],
      size: members.length,
      ready: 0,
      members: members.map((m) => ({
        post_id: m,
        platform_id: 'p1',
        social_account_id: '',
        post_type: 'text-post',
        status: 'draft',
        scheduled_at: null,
      })),
    }
    return { ...post(id, 'draft', null), piece }
  }
  const A = ['a0', 'a1', 'a2']
  const a0 = linked('a0', 'A', A)
  const a1 = linked('a1', 'A', A)
  const a2 = linked('a2', 'A', A)
  const b1 = linked('b1', 'B', ['b0', 'b1'])
  const plain = post('p', 'draft', null)

  it('reaches the posts in a message, and says what it leaves alone', () => {
    expect(planUnlink([a1, plain])).toEqual({
      linked: [a1],
      notLinked: 1,
      original: false,
    })
    expect(planUnlink([a0]).original).toBe(true)
  })

  it('runs each message on its own, its adaptations before its original', () => {
    expect(
      unlinkRuns([a0, plain, b1, a2, a1]).map((run) => run.map((p) => p.id)),
    ).toEqual([['a2', 'a1', 'a0'], ['b1']])
  })

  it('warns of a hand-over only when the original leaves posts behind', () => {
    expect(handsOverOriginal([a0])).toBe(true)
    expect(handsOverOriginal([a0, a1, a2])).toBe(false)
    expect(handsOverOriginal([a1, plain])).toBe(false)
  })
})
