import { describe, expect, it } from 'vitest'
import { t } from '@/test/i18n'
import type {
  MessagesGrid,
  MessagesGridCell,
  PieceStatsPost,
} from '@/types/analytics'
import {
  gapReason,
  gridSummary,
  leadSentence,
  signedPercent,
  tileTint,
} from './messageCopy'

/**
 * The words CON-641 builds from CON-635's numbers: the lead sentence, the
 * reasons a comparison is missing, and the grid's summary line.
 */

const post = (over: Partial<PieceStatsPost> = {}): PieceStatsPost => ({
  post_id: 'li',
  platform_id: 'linkedin',
  social_account_id: '',
  is_original: true,
  published_at: '2026-12-15T09:00:00Z',
  seen_by: { metric: 'impressions', value: 20_000 },
  reactions: 700,
  comments: 50,
  shares: 70,
  link_clicks: 100,
  engagements: 820,
  interactions: 920,
  engagement_rate: 0.041,
  against_typical: 1.92,
  direction: 'above',
  baseline: null,
  metrics_state: 'ready',
  ...over,
})

describe('signedPercent', () => {
  it('signs the difference from usual with a true minus', () => {
    expect(signedPercent(1.92, 'en')).toBe('+92%')
    expect(signedPercent(0.9, 'en')).toBe('−10%')
    expect(signedPercent(1, 'en')).toBe('0%')
  })
})

describe('the lead sentence (CON-641)', () => {
  // Rendered as `<Trans>` renders it, the platform's bold tags taken off.
  const lead = (over: Partial<PieceStatsPost>) => {
    const sentence = leadSentence(t, post(over), 'LinkedIn', 'LinkedIn', 'en')
    return (
      sentence &&
      String(t(sentence.key, sentence.values)).replace(/<\/?b>/g, '')
    )
  }

  it('bolds the platform (CON-675)', () => {
    const sentence = leadSentence(t, post(), 'LinkedIn', 'LinkedIn', 'en')!
    expect(String(t(sentence.key, sentence.values))).toContain(
      'on <b>LinkedIn</b>:',
    )
  })

  it('says about twice near 2×, and the multiple elsewhere', () => {
    expect(lead({})).toBe(
      'This message did best on LinkedIn: 4.1% engagement, about twice what LinkedIn posts usually get.',
    )
    expect(lead({ against_typical: 1.4 })).toBe(
      'This message did best on LinkedIn: 4.1% engagement, 1.4× what LinkedIn posts usually get.',
    )
  })

  it('follows the server’s direction, not a threshold of its own', () => {
    expect(lead({ against_typical: 1.05, direction: 'typical' })).toBe(
      'This message did best on LinkedIn: 4.1% engagement, about what LinkedIn posts usually get.',
    )
    expect(
      lead({
        engagement_rate: 0.021,
        against_typical: 0.7,
        direction: 'below',
      }),
    ).toBe(
      'This message did best on LinkedIn: 2.1% engagement, still below what LinkedIn posts usually get.',
    )
  })

  it('says the rate alone with no multiple, interactions with no rate', () => {
    expect(
      lead({
        against_typical: null,
        direction: null,
        baseline: 'insufficient_history',
      }),
    ).toBe('This message did best on LinkedIn: 4.1% engagement.')
    expect(
      lead({ engagement_rate: null, against_typical: null, direction: null }),
    ).toBe('This message did best on LinkedIn: 920 interactions.')
  })

  it('says nothing with no best post', () => {
    expect(leadSentence(t, undefined, 'LinkedIn', 'LinkedIn', 'en')).toBeNull()
  })
})

describe('why there is no comparison', () => {
  it('names the reason the server gave', () => {
    const why = (s: Partial<PieceStatsPost>) =>
      gapReason(t, { ...post(), ...s }, 'LinkedIn')
    expect(why({ metrics_state: 'awaiting_platform' })).toBe(
      'Waiting for LinkedIn’s numbers',
    )
    expect(why({ metrics_state: 'not_tracked' })).toBe(
      'LinkedIn shares no numbers for this post',
    )
    expect(why({ baseline: 'insufficient_history' })).toBe(
      'Too few LinkedIn posts to compare with yet',
    )
    expect(why({ baseline: 'no_reach' })).toBe(
      'LinkedIn reports no reach for this post',
    )
    expect(why({})).toBeUndefined()
  })
})

describe('the grid’s summary line', () => {
  const cell = (
    direction: MessagesGridCell['direction'],
  ): MessagesGridCell => ({
    post_id: 'p',
    against_typical: direction ? 1 : null,
    direction,
    baseline: null,
    engagement_rate: 0.03,
    metrics_state: 'ready',
  })
  const grid = (
    cells: Record<string, MessagesGridCell | null>[],
  ): MessagesGrid => ({
    window: { from: '2026-12-01', to: '2026-12-28', days: 28 },
    updated_at: '',
    platforms: ['li', 'fb', 'x'],
    rows: cells.map((c, i) => ({
      piece_id: null,
      post_id: `m${i}`,
      title: `M${i}`,
      published_at: '',
      cells: { li: null, fb: null, x: null, ...c },
    })),
  })
  const name = (id: string) => ({ li: 'LinkedIn', fb: 'Facebook', x: 'X' })[id]!

  it('leads with the most above, tails with the most below', () => {
    const g = grid([
      { li: cell('above'), fb: cell('typical'), x: cell('below') },
      { li: cell('above'), fb: cell('above') },
      { li: cell('above') },
    ])
    expect(gridSummary(t, g, name, 'en')).toBe(
      'LinkedIn did better than usual on all 3 messages it carried; X did worse on its only one.',
    )
  })

  it('counts some of a platform’s messages when not all went one way', () => {
    const g = grid([
      { li: cell('above') },
      { li: cell('above') },
      { li: cell('typical') },
    ])
    expect(gridSummary(t, g, name, 'en')).toBe(
      'LinkedIn did better than usual on 2 of its 3 messages.',
    )
  })

  it('writes no line when nothing went either way', () => {
    expect(
      gridSummary(t, grid([{ li: cell('typical') }, { fb: cell(null) }]), name),
    ).toBeNull()
  })
})

describe('a grid tile’s tint (CON-675)', () => {
  it('steps at the percent the tile shows, 20% and 50% included', () => {
    expect(tileTint(1.19)).toBe('bg-positive/10')
    expect(tileTint(1.2)).toBe('bg-positive/20')
    expect(tileTint(0.8)).toBe('bg-negative/20')
    expect(tileTint(1.5)).toBe('bg-positive/35')
    expect(tileTint(0.5)).toBe('bg-negative/30')
  })

  it('is grey with nothing to compare, or no change', () => {
    expect(tileTint(null)).toBe('bg-secondary')
    expect(tileTint(1.004)).toBe('bg-secondary')
  })
})
