import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  offerOutcome,
  parseHistoryResult,
  streamAssistantTurn,
  type AssistantStreamEvent,
} from './assistant'
import { adaptationsResults } from './assistantAdaptations'

/**
 * The post pack on a post and its adaptations (CON-636, drawn by CON-642):
 * the offers' cards, the stream's per-draft events, the results and what a
 * confirmed run left undone.
 */

const ADAPTATION = {
  platformId: 'threads',
  socialAccountId: 'th-nw',
  accountName: 'Northwind',
  postType: 'thread',
  parts: 3,
  scheduledAt: '2026-12-16T10:00:00Z',
  preview: 'We stopped writing briefs 18 months ago.',
  note: '',
}

const CARRY = {
  postId: 'x1',
  platformId: 'twitter',
  socialAccountId: 'x-nw',
  accountName: 'Northwind',
  threadPosts: 4,
  changedPosts: [2],
  lines: [{ before: ['A short note.'], after: ['A one-page note.'] }],
}

describe('the offers’ cards', () => {
  it('reads an adapt card: its action, its count, each draft and each skip', () => {
    const result = parseHistoryResult(
      JSON.stringify({
        explanation: 'Facebook already has its version.',
        results: {},
        proposals: [
          {
            id: 'pr1',
            tool: 'createAdaptations',
            summary: 'Create 3 drafts adapted from the original',
            card: {
              verb: 'Create 3 drafts',
              action: 'adapt',
              count: 3,
              rows: [
                {
                  kind: 'adaptation',
                  label: 'account:th-nw',
                  value: 'Threads',
                  note: ADAPTATION.preview,
                  adaptation: ADAPTATION,
                },
                {
                  kind: 'kept',
                  value: 'Left out',
                  skip: {
                    code: 'account_already_in_piece',
                    platformId: 'linkedin',
                    socialAccountId: 'li-mk',
                  },
                },
              ],
            },
          },
        ],
      }),
      'post',
    )
    const card = result.proposals[0].card
    expect(card).toMatchObject({ action: 'adapt', count: 3 })
    expect(card?.rows[0].adaptation).toEqual(ADAPTATION)
    expect(card?.rows[1].skip).toEqual({
      code: 'account_already_in_piece',
      platformId: 'linkedin',
      socialAccountId: 'li-mk',
      postId: undefined,
    })
  })

  it('reads a carry row’s changed lines and where in a thread they fall', () => {
    const result = parseHistoryResult(
      JSON.stringify({
        explanation: 'Two of them still say the old thing.',
        results: {},
        proposals: [
          {
            id: 'pr2',
            tool: 'applyCarryOver',
            summary: 'Carry the original’s change over to 1 post',
            card: {
              action: 'carry_over',
              count: 1,
              rows: [
                { kind: 'carry', value: 'X: 1 line changes', carry: CARRY },
              ],
            },
          },
        ],
      }),
      'post',
    )
    expect(result.proposals[0].card?.rows[0].carry).toEqual(CARRY)
  })
})

describe('the post pack’s results', () => {
  it('reads the drafts made, the stats and a carry-over', () => {
    const out = adaptationsResults({
      adaptations: {
        posts: [
          {
            postId: 'p9',
            campaignId: 'c1',
            title: 'Why we stopped writing briefs',
            platformId: 'threads',
            socialAccountId: 'th-nw',
            postType: 'thread',
            status: 'draft',
            scheduledAt: null,
          },
        ],
        failed: [
          { platformId: 'twitter', socialAccountId: 'x-nw', code: 'timeout' },
        ],
        made: 1,
        total: 2,
      },
      pieceStats: {
        pieceId: 'pc1',
        data: { piece_id: 'pc1', posts: [], totals: {}, best_post_id: null },
        notOut: [{ postId: 'ig', platformId: 'instagram', status: 'draft' }],
      },
      carriedOver: {
        saved: [{ postId: 'x1', versionNumber: 7 }],
        skipped: [{ postId: 'li2', reason: 'published' }],
      },
    })
    expect(out?.made?.posts[0]).toMatchObject({
      postId: 'p9',
      scheduledAt: null,
    })
    expect(out?.made?.failed).toEqual([
      { platformId: 'twitter', socialAccountId: 'x-nw', code: 'timeout' },
    ])
    expect(out?.stats).toMatchObject({ pieceId: 'pc1', reason: undefined })
    expect(out?.stats?.notOut).toHaveLength(1)
    expect(out?.carried).toEqual({
      saved: [{ postId: 'x1', versionNumber: 7 }],
      skipped: [{ postId: 'li2', reason: 'published' }],
    })
  })

  it('reads stats with nothing to draw as their reason, a lone post as no message', () => {
    expect(
      adaptationsResults({
        pieceStats: { pieceId: null, data: null, reason: 'not_configured' },
      })?.stats,
    ).toEqual({
      pieceId: null,
      data: undefined,
      reason: 'not_configured',
      notOut: [],
    })
    expect(adaptationsResults({ action: 'edited' })).toBeUndefined()
  })
})

describe('what a confirmed run left undone', () => {
  it('words an adapt miss from its code, named by its platform', () => {
    const outcome = offerOutcome({
      status: 'ok',
      result: {
        posts: [{ postId: 'p9' }],
        failed: [{ platformId: 'twitter', code: 'timeout' }],
        made: 1,
        total: 2,
        notMade: [{ id: 'account:x-nw', platform: 'X', reason: 'timeout' }],
        retryProposalId: 'pr9',
      },
    })
    expect(outcome?.notMade).toEqual([
      { id: 'account:x-nw', title: 'X', reason: 'timeout', code: 'timeout' },
    ])
    expect(outcome?.retryProposalId).toBe('pr9')
    expect(outcome).toMatchObject({ made: 1, total: 2 })
  })

  it('words a carry-over’s skips and failures from their codes (CON-667)', () => {
    const outcome = offerOutcome({
      status: 'ok',
      result: {
        saved: [],
        skipped: [{ postId: 'li2', reason: 'published' }],
        failed: [{ postId: 'x1', code: 'writer_failed' }],
        made: 0,
        total: 2,
        notMade: [
          { id: 'li2', reason: 'published' },
          { id: 'x1', reason: 'writer_failed' },
        ],
      },
    })
    expect(outcome?.notMade.map((n) => n.code)).toEqual([
      'published',
      'writer_failed',
    ])
  })

  it('never shows a reason that isn’t a code, from a server before CON-667', () => {
    const outcome = offerOutcome({
      status: 'ok',
      result: {
        saved: [],
        skipped: [],
        made: 0,
        total: 1,
        notMade: [
          { id: 'x1', reason: 'pq: deadlock detected (SQLSTATE 40P01)' },
        ],
      },
    })
    expect(outcome?.notMade[0].code).toBe('internal')
  })

  it('leaves another pack’s reasons as its prose', () => {
    const outcome = offerOutcome({
      status: 'ok',
      notMade: [{ id: 'i1', title: 'An idea', reason: 'The writer timed out' }],
    })
    expect(outcome?.notMade[0]).toEqual({
      id: 'i1',
      title: 'An idea',
      platform: undefined,
      reason: 'The writer timed out',
    })
  })
})

describe('the stream (CON-636)', () => {
  afterEach(() => vi.unstubAllGlobals())

  const stream = async (body: string) => {
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          new Response(body, {
            status: 200,
            headers: { 'Content-Type': 'text/event-stream' },
          }),
      ),
    )
    const events: AssistantStreamEvent[] = []
    await streamAssistantTurn(
      {
        instruction: 'adapt this',
        viewContext: {
          version: 1,
          screen: 'post',
          scope: { kind: 'post', id: 'li' },
        },
      },
      (e) => events.push(e),
    )
    return events
  }
  const sse = (kind: string, data: object) =>
    `event: ${kind}\ndata: ${JSON.stringify(data)}\n\n`

  it('counts the adaptations written, then lands each draft created on the calendar', async () => {
    const events = await stream(
      sse('adapt_plan_started', { sourcePostId: 'li', total: 3, skipped: 1 }) +
        sse('adapt_draft_written', {
          platformId: 'threads',
          done: 1,
          total: 3,
          ok: true,
        }) +
        sse('adapt_draft_created', {
          post: {
            postId: 'p9',
            campaignId: 'c1',
            title: 'Why we stopped writing briefs',
            platformId: 'threads',
            postType: 'thread',
            status: 'draft',
            scheduledAt: '2026-12-16T10:00:00Z',
          },
          done: 1,
          total: 3,
        }) +
        sse('adapt_complete', { posts: [] }),
    )
    expect(events).toEqual([
      { type: 'step_count', done: 0, total: 3 },
      { type: 'step_count', done: 1, total: 3 },
      {
        type: 'post_generated',
        post: {
          id: 'p9',
          campaign_id: 'c1',
          title: 'Why we stopped writing briefs',
          content: '',
          platform_id: 'threads',
          platform_post_type: 'thread',
          campaign_type_phase_id: null,
          scheduled_at: '2026-12-16T10:00:00Z',
        },
      },
      { type: 'step_count', done: 1, total: 3 },
    ])
  })

  it('carries the reason of a stream error, for the spending limit’s own words', async () => {
    const events = await stream(
      sse('error', {
        message: 'usage_limit_exceeded: monthly cap 5000000 micros',
        code: 402,
        reason: 'usage_limit_exceeded',
      }),
    )
    expect(events).toEqual([
      expect.objectContaining({
        type: 'error',
        status: 402,
        reason: 'usage_limit_exceeded',
      }),
    ])
  })
})
