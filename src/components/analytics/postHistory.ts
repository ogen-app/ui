import type { TFunction } from 'i18next'
import { counted, formatNumber } from '@/lib/intl'
import {
  bucketSeries,
  formatMeasure,
  measureCopy,
  ratioSeries,
  rateFloor,
  runningTotal,
  verdictIsGood,
} from './format'
import {
  MEASURES,
  readingShape,
  type Insight,
  type MeasureId,
  type PostMetric,
  type PostPace,
  type PostPerformanceView,
  type PostSeriesPoint,
  type PostSeriesReading,
  type PostTypicalPoint,
} from './types'

/**
 * The post's "What happened" card, as arithmetic and sentences: the shape a
 * measure is drawn in, the sentence about pace, the line about the picked
 * measure and the hours along the bottom. Pure, so each rule can be argued with
 * in a test rather than read out of a component.
 */

/**
 * The points a measure is drawn from, shaped for a reading — for the chart and
 * for the tile's sparkline alike, so the two can never draw one measure in two
 * shapes (the rule `drawnSeries` keeps on the campaign).
 *
 * `null` means *nothing recorded how this arrived* — a state of its own, and
 * not the same as a series of zeroes.
 *
 * The rate is derived here and never carried, because a rate cannot be summed
 * into a day or accumulated into a running total; "cumulative engagement rate"
 * is the mistake `MeasureMeta.kind` exists to prevent. Divided fresh from the
 * two flows at whatever bucketing is on screen, it is honest at all three
 * readings — and it cannot drift from the reach and interactions tiles, because
 * it is made out of them.
 */
export function postSeries(
  view: PostPerformanceView,
  measure: MeasureId,
  reading: PostSeriesReading,
): PostSeriesPoint[] | null {
  const { mode, interval } = readingShape(reading)
  const shape = (points: PostSeriesPoint[]) => {
    const bucketed = bucketSeries(points, interval)
    return mode === 'cumulative' ? runningTotal(bucketed) : bucketed
  }
  // Two points is the floor, and it is asked of the **raw** hours rather than
  // of the buckets: a four-hour-old post summed into days is one column, which
  // is a fine thing to draw and emphatically not "no history recorded".
  const hourly = (id: MeasureId) => {
    const found = view.series.find((s) => s.measure === id)
    return found && found.points.length > 1 ? found.points : null
  }

  if (measure !== 'engagement_rate') {
    const points = hourly(measure)
    return points ? shape(points) : null
  }

  const flows = [hourly('interactions'), hourly('reach')]
  if (!flows[0] || !flows[1]) return null
  // Each flow's hours end at its own last change, and the division pairs them
  // hour by hour — so the shorter one is carried on, with nothing arriving, to
  // where the other ends. Otherwise the last point divides all of the
  // interactions by the reach of some hours earlier, and the chart ends on a
  // rate the tile above it never had (CON-595).
  const end = Math.max(...flows.map((f) => f![f!.length - 1].hour))
  const [interactions, reach] = flows.map((f) => shape(carriedTo(f!, end)))
  const rate = ratioSeries(
    interactions,
    reach,
    // The floor is a per-bucket problem and gets a per-bucket answer. A running
    // denominator is the post's whole reach so far, so it is past anything
    // worth flooring by its second point.
    mode === 'interval' ? rateFloor(reach) : 0,
  )
  // The running rate starts at the first hour anybody was reached. Before it
  // there is nothing to divide, and a line along 0% would draw a post that
  // started at nothing and jumped, which is not a thing that happened.
  if (mode === 'cumulative') {
    const first = reach.findIndex((p) => p.value > 0)
    return first < 0 ? null : rate.slice(first)
  }
  return rate
}

/** Hourly arrivals, carried on with empty hours to `end`. */
function carriedTo(points: PostSeriesPoint[], end: number): PostSeriesPoint[] {
  const last = points[points.length - 1]
  const from = Date.parse(last.at)
  return points.concat(
    Array.from({ length: end - last.hour }, (_, i) => ({
      at: new Date(from + (i + 1) * 3_600_000).toISOString(),
      hour: last.hour + i + 1,
      value: 0,
    })),
  )
}

/** Whether a measure's running line starts from nothing at publication. */
export function startsAtZero(measure: MeasureId): boolean {
  return MEASURES[measure].kind === 'flow'
}

/**
 * The hours a bucket covers on the post's timeline: `(start, end]`.
 *
 * An hour bucket ends at its own `hour`; a day bucket ends there too, but its
 * last day may be partial, so the start is read off the day it falls in rather
 * than off its length.
 */
export function bucketSpan(
  point: PostSeriesPoint,
  interval: 'hour' | 'day',
): { start: number; end: number } {
  if (interval === 'hour') return { start: point.hour - 1, end: point.hour }
  const day = Math.max(1, Math.ceil(point.hour / 24))
  return { start: (day - 1) * 24, end: point.hour }
}

/**
 * The running total at an age, read the way a snapshot holds: the last reading
 * at or before it. A bucket's total was read during its hour, so it holds from
 * the bucket's start.
 */
export function totalAt(
  points: PostSeriesPoint[],
  hour: number,
): number | null {
  let value: number | null = null
  for (const point of points) {
    if (point.hour - 1 > hour) break
    value = point.value
  }
  return value
}

/** The usual range at an age, read straight across between the server's days. */
export function bandAt(
  points: PostTypicalPoint[],
  hour: number,
): { low: number; mid: number; high: number } | null {
  if (points.length === 0) return null
  if (hour <= points[0].hour) return hour < points[0].hour ? null : points[0]
  for (let i = 1; i < points.length; i++) {
    const b = points[i]
    if (hour <= b.hour) {
      const a = points[i - 1]
      const f = (hour - a.hour) / (b.hour - a.hour)
      return {
        low: a.low + (b.low - a.low) * f,
        mid: a.mid + (b.mid - a.mid) * f,
        high: a.high + (b.high - a.high) * f,
      }
    }
  }
  return null
}

/**
 * A span of hours as the sentence reads it: `9 hours`, `41 days`. Hours up to
 * two days, where they stop being something anybody counts in.
 */
export function spanOf(t: TFunction, hours: number): string {
  const h = Math.max(0, Math.round(hours))
  if (h < 48) return t('analytics.units.spanHours', { count: h })
  return t('analytics.units.spanDays', { count: Math.round(h / 24) })
}

/**
 * Half-lives within this factor of each other read as "about as fast". Wide on
 * purpose: both are read off hourly snapshots, so a post at 12 hours against a
 * usual 15 is within the measurement's own grain.
 */
const PACE_FASTER = 0.67
const PACE_SLOWER = 1.5

/**
 * The span the lead sentence turns on — "the first 9 hours" — which the card
 * sets in bold. `null` whenever {@link paceSentence} would say nothing.
 */
export function paceSpan(t: TFunction, pace: PostPace | null): string | null {
  if (pace?.halfLife == null || pace.typicalHalfLife == null) return null
  if (pace.typicalHalfLife <= 0) return null
  // Never under an hour: the snapshots are hourly, and "the first 0 hours" is
  // the first hour.
  return t('analytics.post.paceFirst', counted(Math.max(1, pace.halfLife)))
}

/**
 * The card's lead sentence: how fast the post earned its reach, against how
 * fast yours usually do.
 *
 * Said only when both half-lives are known — the post's needs two snapshots
 * and some reach, the workspace's needs enough finished posts — and never
 * half-said: a sentence about pace with one side missing is a guess.
 */
export function paceSentence(
  t: TFunction,
  pace: PostPace | null,
  stillCounting: boolean,
): string | null {
  const first = paceSpan(t, pace)
  if (first === null || pace?.halfLife == null || !pace.typicalHalfLife) {
    return null
  }
  const half = Math.max(1, pace.halfLife)
  const ratio = half / pace.typicalHalfLife

  let sentence: string
  if (ratio <= PACE_FASTER) {
    const times = pace.typicalHalfLife / half
    sentence =
      Math.abs(times - 2) < 0.25
        ? t('analytics.post.paceTwice', { first })
        : t('analytics.post.paceFaster', {
            first,
            times: formatNumber(times, { maximumFractionDigits: 1 }),
          })
  } else if (ratio >= PACE_SLOWER) {
    sentence = t('analytics.post.paceSlower', {
      first,
      typical: spanOf(t, pace.typicalHalfLife),
    })
  } else {
    sentence = t('analytics.post.paceSame', { first })
  }
  return stillCounting
    ? `${sentence} ${t('analytics.post.paceStillCounting')}`
    : sentence
}

/**
 * Under this, on both sides, a count is a handful of people and the comparison
 * is a hint rather than a finding — 4 saves against a typical 2 is "twice
 * typical" and two people.
 */
const SMALL_NUMBER = 10

/**
 * The first line under the chart: which side of usual the picked measure is
 * on, with both numbers.
 *
 * The side is the server's (`PostMetric.band`), the one the tile's chip says,
 * so the two can never disagree. Left out when there is no typical figure to
 * put beside it.
 */
export function bandInsight(t: TFunction, metric: PostMetric): Insight | null {
  if (!metric.band || metric.typical === undefined) return null
  const args = {
    measure: measureCopy(t, metric.measure).label,
    value: formatMeasure(t, metric.measure, metric.value),
    typical: formatMeasure(t, metric.measure, metric.typical),
  }
  const small =
    MEASURES[metric.measure].format === 'count' &&
    metric.value < SMALL_NUMBER &&
    metric.typical < SMALL_NUMBER
  const side = metric.band === 'typical' ? 'within' : metric.band
  const good = verdictIsGood(metric.measure, side)

  return {
    id: `band-${metric.measure}`,
    text:
      metric.band === 'above'
        ? t('analytics.post.bandAbove', args)
        : metric.band === 'below'
          ? t('analytics.post.bandBelow', args)
          : t('analytics.post.bandTypical', args),
    tone: good === null ? 'neutral' : good ? 'positive' : 'negative',
    basis: small ? t('analytics.post.smallNumber', args) : undefined,
  }
}

/**
 * Whether nothing on the card has a usual range to be held against — every
 * comparison came back on too thin a baseline, and no band was served.
 *
 * Only when **none** of the shown measures has one: then the band, the chips
 * and the lead sentence are all missing for the same reason, and the card says
 * it once. When some do, each tile's "no typical yet" says it for itself.
 */
export function noBaseline(
  metrics: PostMetric[],
  typical: PostPerformanceView['typical'],
): boolean {
  return metrics.every(
    (m) =>
      m.band === undefined &&
      m.typical === undefined &&
      !typical.some((curve) => curve.measure === m.measure),
  )
}

/**
 * The note at the foot, after "Updated …": whether the figures are still
 * moving, and for how long yours usually do.
 */
export function countingNote(
  t: TFunction,
  stillCounting: boolean,
  pace: PostPace | null,
): string | null {
  if (!stillCounting) return null
  return pace?.settledBy != null
    ? t('analytics.post.settleNote', { span: spanOf(t, pace.settledBy) })
    : t('analytics.post.maturityCounting')
}

export interface HourTick {
  /** Hours since publishing. */
  hour: number
  label: string
}

/** Past a week the axis counts in days, the unit the reader is thinking in. */
const DAYS_AFTER_HOURS = 7 * 24

/**
 * The hours along the bottom of the chart: "published", a few round steps,
 * and "now · 70 h" at the end.
 *
 * Round steps rather than evenly spaced fractions — "24 h" is a mark anybody
 * can read a bend against, "17.5 h" is not. A step that would land too close
 * to "now" is dropped rather than letting the two labels collide.
 */
export function hourTicks(t: TFunction, ageHours: number): HourTick[] {
  const age = Math.max(1, ageHours)
  const days = age > DAYS_AFTER_HOURS
  const unit = days ? 24 : 1
  // No gap between 2 and 7 days: a nine-day post on weeks reads "7 d" and
  // nothing else, where 3 d and 6 d give the bend something to be read against.
  const steps = days ? [1, 2, 3, 5, 7, 14, 30, 60] : [1, 2, 3, 6, 12, 24, 48]
  const span = age / unit
  const step = steps.find((s) => span / s <= 4) ?? steps[steps.length - 1]
  const label = (n: number) =>
    days
      ? t('analytics.post.axisDays', counted(n))
      : t('analytics.post.axisHours', counted(n))

  const ticks: HourTick[] = [
    { hour: 0, label: t('analytics.post.axisPublished') },
  ]
  for (let k = step; k * unit < age; k += step) {
    if ((age - k * unit) / age < 0.12) break
    ticks.push({ hour: k * unit, label: label(k) })
  }
  ticks.push({
    hour: age,
    label: t('analytics.post.axisNow', {
      span: label(days ? Math.round(age / 24) : age),
    }),
  })
  return ticks
}
