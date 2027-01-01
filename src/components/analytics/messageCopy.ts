import type { TFunction } from 'i18next'
import { counted, formatNumber } from '@/lib/intl'
import { formatPercent } from './format'
import type {
  AgainstBaseline,
  MessagesGrid,
  MetricsState,
  PieceStatsPost,
} from '@/types/analytics'

/**
 * The words CON-641 builds from CON-635's numbers. The server decides every
 * figure, every direction and which post did best; what is written here is
 * only how to say it — no thresholds, no sums, no grouping.
 */

/**
 * "Against its usual" as a signed percent: 1.92 → "+92%", 0.9 → "−10%". The
 * sign is a true minus, so a column of them reads evenly.
 */
export function signedPercent(multiple: number, locale?: string): string {
  return formatNumber(
    multiple - 1,
    { style: 'percent', signDisplay: 'exceptZero', maximumFractionDigits: 0 },
    locale,
  ).replace('-', '−')
}

/**
 * Which way a multiple goes, by its sign — the colour follows the figure the
 * reader sees (CON-675: "−5%" is red even where the server calls it about
 * usual). The words a screen reader hears stay the server's `direction`.
 */
export function signOf(multiple: number): 'rise' | 'fall' | 'flat' {
  const percent = Math.round((multiple - 1) * 100)
  return percent > 0 ? 'rise' : percent < 0 ? 'fall' : 'flat'
}

/**
 * A grid tile's fill (7.1-C): green for a rise, stronger the further above
 * usual; red for a fall, stronger the further below; grey with nothing to
 * compare. The text on it stays the foreground colour, so every tint passes
 * contrast — the sign and the tint carry the direction.
 */
export function tileTint(multiple: number | null): string {
  if (multiple === null) return 'bg-secondary'
  // By the percent the tile shows, so "+20%" is at the 20% step: 1.2 − 1 is
  // a hair under 0.2 in floating point.
  const swing = Math.abs(Math.round((multiple - 1) * 100))
  const step = swing >= 50 ? 2 : swing >= 20 ? 1 : 0
  switch (signOf(multiple)) {
    case 'rise':
      return ['bg-positive/10', 'bg-positive/20', 'bg-positive/35'][step]
    case 'fall':
      return ['bg-negative/10', 'bg-negative/20', 'bg-negative/30'][step]
    default:
      return 'bg-secondary'
  }
}

/**
 * Why a post has no "against its usual", by what the server said: still
 * waiting, untracked, too little history, or no reach. `undefined` when it
 * gave no reason.
 */
export function gapReason(
  t: TFunction,
  {
    metrics_state,
    baseline,
  }: { metrics_state: MetricsState; baseline: AgainstBaseline | null },
  platform: string,
): string | undefined {
  if (metrics_state === 'awaiting_platform')
    return t('analytics.across.waiting', { platform })
  if (metrics_state === 'not_tracked')
    return t('analytics.across.notTracked', { platform })
  if (baseline === 'insufficient_history')
    return t('analytics.across.tooFew', { platform })
  if (baseline === 'no_reach')
    return t('analytics.across.noReach', { platform })
  return undefined
}

/** "About twice" stands for a multiple this close to 2. */
const TWICE: readonly [number, number] = [1.9, 2.1]

/** A sentence to render through `<Trans>`: its key and its values. */
export type LeadSentence = {
  key:
    | 'analytics.across.bestNoRate'
    | 'analytics.across.bestTwice'
    | 'analytics.across.bestTimes'
    | 'analytics.across.bestTypical'
    | 'analytics.across.bestBelow'
    | 'analytics.across.bestPlain'
  values: Record<string, string | number>
}

/**
 * The card's lead: where the message did best, and how that compares with
 * the platform's usual — in the server's direction, never a threshold here.
 * Every template carries `<b>` round the platform, so the caller renders it
 * through `<Trans>` (CON-675). `null` when no post did best.
 */
export function leadSentence(
  t: TFunction,
  best: PieceStatsPost | undefined,
  /** Where it did best: the platform, with its account where it has two. */
  where: string,
  /** The platform alone, whose usual the rate is held against. */
  platform: string,
  locale?: string,
): LeadSentence | null {
  if (!best) return null
  if (best.engagement_rate === null)
    return best.interactions === null
      ? null
      : {
          key: 'analytics.across.bestNoRate',
          values: { ...counted(best.interactions, locale), where },
        }
  const values = {
    where,
    platform,
    rate: formatPercent(t, best.engagement_rate),
  }
  const multiple = best.against_typical
  switch (multiple === null ? null : best.direction) {
    case 'above':
      return multiple! >= TWICE[0] && multiple! <= TWICE[1]
        ? { key: 'analytics.across.bestTwice', values }
        : {
            key: 'analytics.across.bestTimes',
            values: {
              ...values,
              times: formatNumber(
                multiple!,
                { maximumFractionDigits: 1 },
                locale,
              ),
            },
          }
    case 'typical':
      return { key: 'analytics.across.bestTypical', values }
    case 'below':
      return { key: 'analytics.across.bestBelow', values }
    default:
      return { key: 'analytics.across.bestPlain', values }
  }
}

/**
 * The line under the campaign's grid: the platform with the most messages
 * above its usual, then the one with the most below, each "on all N" when
 * every measured message went that way — or on "its only one". `null` when
 * no message went either way.
 */
export function gridSummary(
  t: TFunction,
  grid: MessagesGrid,
  nameOf: (platformId: string) => string,
  locale?: string,
): string | null {
  const platforms = grid.platforms ?? []
  const rows = grid.rows ?? []
  const tally = platforms.map((id) => {
    const measured = rows
      .map((row) => row.cells[id])
      .filter((cell) => !!cell?.direction)
    return {
      id,
      measured: measured.length,
      above: measured.filter((c) => c!.direction === 'above').length,
      below: measured.filter((c) => c!.direction === 'below').length,
    }
  })
  const most = (side: 'above' | 'below') =>
    tally.reduce<(typeof tally)[number] | undefined>(
      (top, col) => (col[side] > (top?.[side] ?? 0) ? col : top),
      undefined,
    )
  const say = (
    col: (typeof tally)[number] | undefined,
    side: 'above' | 'below',
  ) => {
    if (!col) return null
    const word = side === 'above' ? 'Better' : 'Worse'
    const platform = nameOf(col.id)
    return col[side] === col.measured
      ? t(`analytics.grid.all${word}`, {
          ...counted(col.measured, locale),
          platform,
        })
      : t(`analytics.grid.some${word}`, {
          ...counted(col[side], locale),
          total: formatNumber(col.measured, {}, locale),
          platform,
        })
  }
  const lead = say(most('above'), 'above')
  const tail = say(most('below'), 'below')
  const text =
    lead && tail ? t('analytics.grid.summary', { lead, tail }) : (lead ?? tail)
  return text && t('analytics.grid.line', { text })
}
