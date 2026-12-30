import { describe, expect, it } from 'vitest'
import { t } from '@/test/i18n'
import { drawnSeries, formatAxisValue, windowPhrase } from './format'
import { MEASURES, type Point } from './types'

/**
 * Which shape a measure is drawn in.
 *
 * The rule earns a test of its own because it used to be written twice — once
 * in the tile and once in the chart under it — and the two drifted: the tile
 * drew per-day buckets beneath a label reading "Cumulative reach" while the
 * chart drew the running total. One measure, one window, two shapes, and
 * nothing on the page to say which was the real one.
 */

const DAYS: Point[] = [
  { date: '2026-09-01', value: 100 },
  { date: '2026-09-02', value: 40 },
  { date: '2026-09-03', value: 60 },
]

describe('drawnSeries', () => {
  it('accumulates a flow onto the headline figure exactly', () => {
    const points = drawnSeries(MEASURES.reach, DAYS, 400)

    // Not merely rising — landing on the tile's own number. Anything else and
    // the reader is left to wonder whether the chart and the figure above it
    // are counting the same thing.
    expect(points.map((p) => p.value)).toEqual([200, 280, 400])
    expect(points[points.length - 1].value).toBe(400)
  })

  it('leaves a level alone', () => {
    // Followers on Wednesday is not Monday's plus Tuesday's; summing a level
    // invents a quantity that does not exist.
    expect(drawnSeries(MEASURES.followers, DAYS, 60)).toEqual(DAYS)
  })

  it('leaves columns alone even when the measure is a flow', () => {
    // The rule is keyed to the chart, not to the kind. No measure ships as both
    // today, so this is the case that would otherwise go unnoticed until one
    // does — and a running total drawn in bars is a staircase nobody reads.
    const flowInBars = { ...MEASURES.reach, chart: 'columns' as const }

    expect(drawnSeries(flowInBars, DAYS, 400)).toEqual(DAYS)
  })

  it('does not scale a window that earned nothing', () => {
    const quiet: Point[] = DAYS.map((p) => ({ ...p, value: 0 }))

    // There is no factor that takes zero to a total, and reaching for one is a
    // division by zero drawn as `NaN` across the whole plot.
    expect(drawnSeries(MEASURES.reach, quiet, 400).map((p) => p.value)).toEqual(
      [0, 0, 0],
    )
  })
})

describe('formatAxisValue', () => {
  it('gives a tiny rate as many decimals as its step needs', () => {
    // 4 interactions over 10,000 reach: one decimal would read 0.0% thrice.
    expect(
      [0, 0.0002, 0.0004].map((v) =>
        formatAxisValue(t, 'engagement_rate', v, 0.0002),
      ),
    ).toEqual(['0.00%', '0.02%', '0.04%'])
  })

  it('drops decimals a round step does not need', () => {
    expect(formatAxisValue(t, 'engagement_rate', 0.02, 0.01)).toBe('2%')
    expect(formatAxisValue(t, 'engagement_rate', 0.015, 0.0075)).toBe('1.50%')
  })

  it('reads a count as the tile does', () => {
    expect(formatAxisValue(t, 'reach', 15_000, 7_500)).toBe('15K')
  })
})

describe('windowPhrase', () => {
  const march = { from: '2026-03-01', to: '2026-03-31', days: 31 }

  it('counts a span back from today', () => {
    expect(windowPhrase(t, march)).toBe('over last 31 days')
  })

  it('names a window asked for by date by its dates', () => {
    // March, opened in December, is not "the last 31 days".
    expect(windowPhrase(t, march, true)).toBe('over Mar 1\u2009–\u200931, 2026')
    expect(
      windowPhrase(t, { from: '2026-03-04', to: '2026-03-04', days: 1 }, true),
    ).toBe('Mar 4, 2026')
  })
})
