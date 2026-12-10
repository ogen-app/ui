import { describe, expect, it } from 'vitest'
import { t } from '@/test/i18n'
import {
  bandAt,
  bandInsight,
  bucketSpan,
  countingNote,
  hourTicks,
  noBaseline,
  paceSentence,
  postSeries,
  totalAt,
} from './postHistory'
import type { PostPace, PostPerformanceView, PostSeriesPoint } from './types'

/**
 * The "What happened" card's rules: the pace sentence and its thresholds, the
 * line about the picked measure, the hours along the bottom, and how a reading
 * is held between snapshots.
 */

function hours(values: number[]): PostSeriesPoint[] {
  return values.map((value, i) => ({
    at: new Date(Date.UTC(2026, 7, 30, 7 + i)).toISOString(),
    hour: i + 1,
    value,
  }))
}

function pace(over: Partial<PostPace> = {}): PostPace {
  return { halfLife: 9, typicalHalfLife: 18, settledBy: 96, ...over }
}

describe('paceSentence', () => {
  it('says twice as fast for a half-life near half the usual', () => {
    expect(paceSentence(t, pace(), false)).toBe(
      'Half of its reach so far came in the first 9 hours, twice as fast as your usual post.',
    )
  })

  it('gives the multiple when it is not near two', () => {
    expect(
      paceSentence(t, pace({ halfLife: 4, typicalHalfLife: 12 }), false),
    ).toBe(
      'Half of its reach so far came in the first 4 hours, 3× as fast as your usual post.',
    )
  })

  it('says slower, with the usual half-life, past one and a half times it', () => {
    expect(
      paceSentence(t, pace({ halfLife: 30, typicalHalfLife: 18 }), false),
    ).toBe(
      'Half of its reach so far came in the first 30 hours, slower than your usual post (18 hours).',
    )
  })

  it('says about as fast between the two thresholds', () => {
    expect(paceSentence(t, pace({ halfLife: 15 }), false)).toBe(
      'Half of its reach so far came in the first 15 hours, about as fast as your usual post.',
    )
  })

  it('says it is still counting when it is', () => {
    expect(paceSentence(t, pace(), true)).toMatch(/ It is still counting\.$/)
  })

  it('reads a half-life under an hour as the first hour', () => {
    expect(
      paceSentence(t, pace({ halfLife: 0, typicalHalfLife: 1 }), false),
    ).toBe(
      'Half of its reach so far came in the first hour, about as fast as your usual post.',
    )
  })

  it('prints the hours the way the language writes numbers', () => {
    expect(
      paceSentence(t, pace({ halfLife: 1500, typicalHalfLife: 3000 }), false),
    ).toMatch(/^Half of its reach so far came in the first 1,500 hours,/)
  })

  it('says nothing when either half-life is missing', () => {
    expect(paceSentence(t, pace({ halfLife: null }), true)).toBeNull()
    expect(paceSentence(t, pace({ typicalHalfLife: null }), true)).toBeNull()
    expect(paceSentence(t, null, true)).toBeNull()
  })
})

describe('bandInsight', () => {
  it('puts the figure beside the typical one, on the server’s side of usual', () => {
    const insight = bandInsight(t, {
      measure: 'reach',
      value: 1369,
      typical: 980,
      band: 'above',
    })

    expect(insight?.text).toBe(
      'Reach is above your usual range for a post this age: 1,369 against a typical 980.',
    )
    expect(insight?.tone).toBe('positive')
    expect(insight?.basis).toBeUndefined()
  })

  it('calls a single-digit comparison a hint', () => {
    const insight = bandInsight(t, {
      measure: 'saves',
      value: 4,
      typical: 2,
      band: 'above',
    })

    expect(insight?.basis).toBe(
      '4 against 2 is a small number — read it as a hint, not a finding.',
    )
  })

  it('is neutral when typical, and absent with nothing to compare', () => {
    expect(
      bandInsight(t, {
        measure: 'clicks',
        value: 11,
        typical: 14,
        band: 'typical',
      })?.tone,
    ).toBe('neutral')
    expect(bandInsight(t, { measure: 'reach', value: 1369 })).toBeNull()
  })
})

describe('countingNote', () => {
  it('says when yours usually settle, while the post is still counting', () => {
    expect(countingNote(t, true, pace())).toBe(
      'Still counting: your posts usually settle by 4 days, so every figure is a floor.',
    )
  })

  it('falls back to the plain caveat without a settling time', () => {
    expect(countingNote(t, true, pace({ settledBy: null }))).toMatch(
      /^Still counting — /,
    )
  })

  it('says nothing once it has stopped counting', () => {
    expect(countingNote(t, false, pace())).toBeNull()
  })
})

describe('hourTicks', () => {
  it('runs from published to now, on round steps', () => {
    expect(hourTicks(t, 70).map((tick) => tick.label)).toEqual([
      'published',
      '24 h',
      '48 h',
      'now · 70 h',
    ])
  })

  it('drops a step that would crowd the end', () => {
    // 48 h would sit two hours from "now" and the two labels would collide.
    expect(hourTicks(t, 50).map((tick) => tick.hour)).toEqual([0, 24, 50])
  })

  it('counts in days past a week', () => {
    const ticks = hourTicks(t, 984)
    expect(ticks[ticks.length - 1].label).toBe('now · 41 d')
    expect(ticks.slice(1, -1).every((tick) => tick.label.endsWith(' d'))).toBe(
      true,
    )
  })

  it('fills a nine-day post with day steps rather than one week', () => {
    expect(hourTicks(t, 216).map((tick) => tick.label)).toEqual([
      'published',
      '3 d',
      '6 d',
      'now · 9 d',
    ])
  })

  it('steps in fives across three weeks', () => {
    expect(hourTicks(t, 480).map((tick) => tick.label)).toEqual([
      'published',
      '5 d',
      '10 d',
      '15 d',
      'now · 20 d',
    ])
  })
})

describe('totalAt', () => {
  it('holds a reading until the next one, from the start of its bucket', () => {
    const running = hours([0, 300, 300, 450])

    expect(totalAt(running, 0)).toBe(0)
    expect(totalAt(running, 1)).toBe(300)
    expect(totalAt(running, 2)).toBe(300)
    expect(totalAt(running, 3)).toBe(450)
    expect(totalAt(running, 10)).toBe(450)
  })
})

describe('bucketSpan', () => {
  it('starts a partial last day at its midnight, not 24 hours back', () => {
    expect(bucketSpan({ at: '', hour: 30, value: 1 }, 'day')).toEqual({
      start: 24,
      end: 30,
    })
    expect(bucketSpan({ at: '', hour: 3, value: 1 }, 'hour')).toEqual({
      start: 2,
      end: 3,
    })
  })
})

describe('bandAt', () => {
  const band = [
    { hour: 0, low: 0, mid: 0, high: 0 },
    { hour: 24, low: 500, mid: 700, high: 900 },
  ]

  it('reads straight across between the server’s days', () => {
    expect(bandAt(band, 12)).toEqual({ low: 250, mid: 350, high: 450 })
  })

  it('says nothing outside the days it covers', () => {
    expect(bandAt(band, 30)).toBeNull()
    expect(bandAt(band.slice(1), 6)).toBeNull()
  })
})

describe('postSeries', () => {
  const view = {
    series: [
      { measure: 'reach', points: hours([0, 0, 100, 100]) },
      { measure: 'interactions', points: hours([0, 0, 4, 1]) },
    ],
  } as unknown as PostPerformanceView

  it('accumulates a flow for the running total', () => {
    expect(postSeries(view, 'reach', 'total')?.map((p) => p.value)).toEqual([
      0, 0, 100, 200,
    ])
  })

  it('starts the running rate at the first hour anybody was reached', () => {
    // Before it there is nothing to divide, and a line along 0% would draw a
    // post that started at nothing and jumped.
    expect(
      postSeries(view, 'engagement_rate', 'total')?.map((p) => p.value),
    ).toEqual([0.04, 0.025])
  })

  it('ends the running rate on the totals, when one flow stopped earlier', () => {
    // Interactions stopped changing at hour 3 and reach kept growing. Paired
    // by index, the last point was 5 ÷ 200 at hour 3 held to now; it has to be
    // all of the interactions over all of the reach, as the tile divides them.
    const uneven = {
      series: [
        { measure: 'reach', points: hours([0, 100, 100, 100, 200]) },
        { measure: 'interactions', points: hours([0, 4, 1]) },
      ],
    } as unknown as PostPerformanceView
    const rate = postSeries(uneven, 'engagement_rate', 'total') ?? []

    expect(rate[rate.length - 1]).toMatchObject({ hour: 5, value: 5 / 500 })
  })

  it('is no history under two raw readings', () => {
    const thin = {
      series: [{ measure: 'saves', points: hours([3]) }],
    } as unknown as PostPerformanceView
    expect(postSeries(thin, 'saves', 'total')).toBeNull()
    expect(postSeries(thin, 'clicks', 'total')).toBeNull()
  })
})

describe('noBaseline', () => {
  const curve = {
    measure: 'reach' as const,
    points: [
      { hour: 0, low: 0, mid: 0, high: 0 },
      { hour: 24, low: 10, mid: 20, high: 30 },
    ],
  }

  it('is true when no shown measure has a usual range', () => {
    expect(
      noBaseline(
        [
          { measure: 'reach', value: 1817 },
          { measure: 'interactions', value: 33 },
        ],
        [],
      ),
    ).toBe(true)
  })

  it('is false when any measure has a range, as a chip or as a band', () => {
    expect(
      noBaseline(
        [
          { measure: 'reach', value: 1817 },
          { measure: 'saves', value: 4, typical: 3, band: 'typical' },
        ],
        [],
      ),
    ).toBe(false)
    expect(noBaseline([{ measure: 'reach', value: 1817 }], [curve])).toBe(false)
  })
})
