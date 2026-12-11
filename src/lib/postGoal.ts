/**
 * A campaign's post goal (CON-182), mirroring the Go `campaigngoal` package.
 *
 * The goal is a **rate**: `estimated_post_count` posts per `goal_cadence`
 * period, where a period is a week or a calendar month. The content-plan flow
 * multiplies the two to decide how much to generate, and the campaign overview
 * reports progress period by period.
 *
 * Note this is not what `estimated_post_count` used to mean. It was the
 * campaign's absolute total until CON-182 reinterpreted it, and the server
 * backfilled every existing campaign to a monthly cadence — so an old total of
 * 12 on a three-month campaign is now read as 36. Anything that treats the
 * column as a whole-campaign figure is wrong; use `postGoalTotal`.
 */

import type { TFunction } from 'i18next'
import { counted } from './intl'

export type GoalCadence = 'week' | 'month'

const GOAL_CADENCES: readonly GoalCadence[] = ['week', 'month']

/** What the server applies to a campaign that leaves the cadence unset. */
export const DEFAULT_GOAL_CADENCE: GoalCadence = 'month'

const DAY_MS = 24 * 60 * 60 * 1000

/**
 * How many goal periods a plan for a campaign with no end date covers —
 * `campaigngoal.HorizonPeriods`: four weeks for a weekly goal, a month for a
 * monthly one.
 */
export function horizonPeriods(cadence: GoalCadence): number {
  return cadence === 'week' ? 4 : 1
}

/**
 * The days a campaign with no end date is planned over, as `YYYY-MM-DD`,
 * both included — `campaigngoal.PlanWindow`: `horizonPeriods` from the later
 * of its start and today. Null without a start. The server reads today in
 * the campaign's timezone and this in the browser's, so the two can differ by
 * a day around midnight.
 */
export function horizonWindow(
  cadence: GoalCadence,
  startDate: string | null,
  today: Date,
): { from: string; to: string } | null {
  const start = startDate ? calendarParts(startDate) : null
  if (!start) return null
  const from = new Date(
    Math.max(
      Date.UTC(start.y, start.m - 1, start.d),
      Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()),
    ),
  )
  let to: Date
  if (cadence === 'week') {
    to = new Date(from.getTime() + (7 * horizonPeriods('week') - 1) * DAY_MS)
  } else {
    // The same day next month, clamped to that month's last day, less one:
    // Jan 31 plans to Feb 27, as `campaigngoal.addMonths` does.
    const y = from.getUTCFullYear()
    const m = from.getUTCMonth()
    const last = new Date(Date.UTC(y, m + 2, 0)).getUTCDate()
    to = new Date(
      Date.UTC(y, m + 1, Math.min(from.getUTCDate(), last)) - DAY_MS,
    )
  }
  return { from: isoDay(from), to: isoDay(to) }
}

function isoDay(date: Date): string {
  return date.toISOString().slice(0, 10)
}

const dayFormats = new Map<string, Intl.DateTimeFormat>()

/**
 * The calendar day an instant falls on in the campaign's timezone (`""` is
 * UTC), as `YYYY-MM-DD` — the day the server counts a post on for the goal,
 * whatever zone the browser is in. An unknown zone reads as UTC, as the
 * server's `settings.ResolveTimezone` falls back.
 */
export function campaignDay(at: Date, timeZone: string): string {
  const zone = timeZone || 'UTC'
  let format = dayFormats.get(zone)
  if (!format) {
    try {
      format = new Intl.DateTimeFormat('en-CA', {
        timeZone: zone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      })
    } catch {
      return campaignDay(at, 'UTC')
    }
    dayFormats.set(zone, format)
  }
  return format.format(at)
}

export function normalizeGoalCadence(
  value: string | null | undefined,
): GoalCadence {
  return GOAL_CADENCES.includes(value as GoalCadence)
    ? (value as GoalCadence)
    : DEFAULT_GOAL_CADENCE
}

/**
 * How many periods the campaign's dates span, rounding a partial trailing
 * period **up** — a campaign running into the first week of a month owes that
 * week's posts.
 *
 * A start with no end date is `horizonPeriods`, the periods one plan for an
 * open-ended campaign covers. Returns 1 for a missing or backwards window,
 * exactly as `campaigngoal.Periods` does: without dates the server treats the
 * per-period count as the whole campaign's total rather than refusing to plan.
 *
 * Both bounds are inclusive days: `end_date` is stored as the day at
 * `T00:00:00` (see `toISODateTime`), the same reading `campaignReadiness` uses
 * for the campaign window.
 */
/**
 * The date's own digits, no clock involved. `Date.parse` would read a
 * `T00:00:00` value in the browser's zone, and then a range crossing a DST
 * shift is short one hour's worth of day, and local midnight east of UTC
 * lands `getUTCMonth` in the previous month.
 */
export function calendarParts(
  value: string,
): { y: number; m: number; d: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value)
  if (!match) return null
  const y = Number(match[1])
  const m = Number(match[2])
  const d = Number(match[3])
  // Round-trip through UTC to reject dates the calendar doesn't have —
  // Date.UTC would silently roll "2026-02-31" into March and the range would
  // count a month that was never asked for.
  const probe = new Date(Date.UTC(y, m - 1, d))
  if (
    probe.getUTCFullYear() !== y ||
    probe.getUTCMonth() !== m - 1 ||
    probe.getUTCDate() !== d
  ) {
    return null
  }
  return { y, m, d }
}

export function periodsInRange(
  cadence: GoalCadence,
  startDate: string | null,
  endDate: string | null,
): number {
  const from = startDate ? calendarParts(startDate) : null
  const to = endDate ? calendarParts(endDate) : null
  if (from && !endDate) return horizonPeriods(cadence)
  if (!from || !to) return 1

  // Both midnights UTC by construction, so the difference is whole days.
  const start = Date.UTC(from.y, from.m - 1, from.d)
  const end = Date.UTC(to.y, to.m - 1, to.d)
  if (end < start) return 1

  if (cadence === 'week') {
    const days = Math.floor((end - start) / DAY_MS) + 1
    return Math.max(1, Math.ceil(days / 7))
  }

  // Calendar months the campaign runs in, not 30-day blocks: a monthly goal is
  // read off a calendar, so Jan 1 – Feb 15 is two months' worth even though it
  // is barely one month long.
  const months = (to.y - from.y) * 12 + (to.m - from.m) + 1
  return Math.max(1, months)
}

/**
 * What the goal works out to over the whole campaign — the number of drafts a
 * full content plan produces. With no end date, one plan's worth: the goal
 * over `horizonPeriods`.
 *
 * `dated` is false when the campaign has no usable window: the goal still
 * counts, once, and the card says so rather than pretending to a schedule the
 * campaign hasn't got. An open-ended campaign is dated: its window is the
 * rolling one each plan covers.
 */
export type PostGoalTotal =
  | {
      kind: 'ok'
      total: number
      periods: number
      dated: boolean
      openEnded: boolean
    }
  | { kind: 'needs-count' }

/** Posts per period × periods — what `campaigngoal.EffectiveCount` returns. */
export function postGoalTotal(
  postsPerPeriod: number | null,
  cadence: GoalCadence,
  startDate: string | null,
  endDate: string | null,
): PostGoalTotal {
  if (postsPerPeriod == null || postsPerPeriod <= 0)
    return { kind: 'needs-count' }

  const openEnded = Boolean(startDate) && !endDate
  const dated = (Boolean(startDate) && Boolean(endDate)) || openEnded
  const periods = periodsInRange(cadence, startDate, endDate)
  return {
    kind: 'ok',
    total: postsPerPeriod * periods,
    periods,
    dated: dated && periods >= 1,
    openEnded,
  }
}

/**
 * The total spelled out as the arithmetic behind it, so the number the
 * campaign is planned against is never just asserted at the user.
 */
export function describePostGoalTotal(
  t: TFunction,
  postsPerPeriod: number | null,
  cadence: GoalCadence,
  total: PostGoalTotal,
): string {
  if (total.kind === 'needs-count')
    return t('campaigns.strategy.goals.total.needsCount')

  const n = postsPerPeriod ?? 0
  const rate = t(
    cadence === 'week'
      ? 'campaigns.strategy.campaigns.perWeek'
      : 'campaigns.strategy.campaigns.perMonth',
    counted(n),
  )

  if (total.openEnded) {
    return t(
      cadence === 'week'
        ? 'campaigns.strategy.goals.total.openEndedWeek'
        : 'campaigns.strategy.goals.total.openEndedMonth',
      { rate, ...counted(total.total) },
    )
  }
  const sum = t('campaigns.strategy.goals.total.sum', counted(total.total))
  if (!total.dated) {
    return t('campaigns.strategy.goals.total.undated', { rate, sum })
  }
  return t('campaigns.strategy.goals.total.formula', {
    rate,
    periods: t(
      cadence === 'week'
        ? 'campaigns.strategy.goals.total.weeks'
        : 'campaigns.strategy.goals.total.months',
      counted(total.periods),
    ),
    sum,
  })
}
