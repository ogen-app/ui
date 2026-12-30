import { useState, type ReactNode } from 'react'
import type { TFunction } from 'i18next'
import { useTranslation } from 'react-i18next'
import { LinkSquare02Icon } from '@hugeicons/core-free-icons'
import { Card } from '@/components/ui/card'
import { TextSelect } from '@/components/ui/text-select'
import { cn } from '@/lib'
import { EmptyChart, PostHistoryChart } from './charts'
import { InsightLine } from './ComparisonSections'
import { usePlatformCatalog } from '@/hooks/usePlatforms'
import { AccountAvatar } from '@/components/ui/account-avatar'
import { accountLabel } from '@/lib/publishingAccount'
import { formatAxisValue, formatMeasure, measureCopy } from './format'
import { PostMeasureTile } from './MeasureTile'
import {
  bandInsight,
  countingNote,
  hourTicks,
  noBaseline,
  paceSentence,
  paceSpan,
  postSeries,
  spanOf,
  startsAtZero,
} from './postHistory'
import { Basis, NotYet } from './shell'
import { Chip } from '@/components/ui/chip'
import { PINTEREST } from '@/lib/pinterest'
import {
  MEASURES,
  readingShape,
  type Insight,
  type MeasureId,
  type PostIdentity,
  type PostMetric,
  type PostPerformanceView,
  type PostSeriesPoint,
  type PostSeriesReading,
} from './types'

/**
 * A post's numbers, as a surface: which post this is, then what happened to it.
 *
 * One analytics card rather than a stack of them (CON-562). It is the
 * campaign's "What happened" asked about one post: tiles that pick the measure,
 * one chart that answers for the tile picked, drawn against the range your
 * posts usually reach **at the same age**, then what we make of it. The stack
 * it replaced gave every measure a card, a switch and a chart of its own, which
 * made a post six screens long and its comparisons six scrolls apart.
 */
export function PostAnalyticsSurface({
  view,
  across,
}: {
  view: PostPerformanceView
  /** The message across its platforms (CON-641), above this post's own. */
  across?: ReactNode
}) {
  return (
    <div className="flex flex-col gap-3">
      <PostIdentityCard post={view.post} />
      {across}
      <PostWhatHappened view={view} />
    </div>
  )
}

/**
 * The order the tiles run in, and which one opens the chart.
 *
 * Not a fixed list of six. Zernio's sweep carries impressions, reach, likes,
 * comments, shares, saves, clicks and views, and which of them come back is
 * the platform's business — a tile appears because its measure was reported,
 * and a measure that wasn't is silent rather than zero. Views comes first
 * because it is only a tile where it is the figure a post is judged by
 * (`leadsWithViews`).
 */
const MEASURE_ORDER: MeasureId[] = [
  'views',
  'reach',
  'impressions',
  'interactions',
  'engagement_rate',
  'saves',
  'clicks',
]

/**
 * Which post this is — the first card, and the only one that never withdraws.
 *
 * Everything below it is a claim about a post: "better than 94% of yours",
 * "+34% on a typical post", a line climbing for twelve days. None of it can be
 * read, sent to anyone, or argued with until the reader knows *which* post,
 * where it went, and when — and on a screen reached from a list of eleven
 * similar-looking rows, that is not something to leave to the browser tab.
 *
 * It carries no figure and no finding, which is what keeps it from being the
 * overview's rival: it is the caption on the surface, not the first of its
 * cards. The date is the part that matters most and is easiest to leave out —
 * absolute for the screenshot, relative because "4 hours ago" is the difference
 * between a floor and a result.
 */
export function PostIdentityCard({ post }: { post: PostIdentity }) {
  const { t } = useTranslation()
  const catalog = usePlatformCatalog()
  const info = catalog.resolve(post.platform)
  const Icon = info?.icon
  // From the cached platform list, by our id — the analytics row names the
  // account only by its handle.
  const account = post.socialAccountId
    ? catalog.account(post.socialAccountId)
    : undefined
  const { permalink } = post

  return (
    <Card
      title={t('analytics.post.identityTitle')}
      // Out of the app, so a new tab: the post's own page on the network.
      action={
        permalink
          ? {
              label: t('analytics.post.openOn', {
                platform: info?.name ?? post.platform,
              }),
              icon: LinkSquare02Icon,
              onClick: () =>
                window.open(permalink, '_blank', 'noopener,noreferrer'),
            }
          : undefined
      }
    >
      <div className="flex items-start gap-3">
        {/* The account's face, badged with the brand mark (CON-550). Which
            platform a post went to changes what every figure below it means —
            a reel's views and a LinkedIn post's impressions are not the same
            currency — so the badge is not optional; the bare mark stays for a
            post whose account we can't find. */}
        {account ? (
          <AccountAvatar
            src={account.avatar_url}
            name={accountLabel(account)}
            platform={info}
            size="md"
          />
        ) : (
          <span className="flex size-10 shrink-0 items-center justify-center rounded-md bg-secondary">
            {Icon ? (
              <Icon
                className="size-6"
                weight="fill"
                style={{ color: info?.color }}
                aria-hidden
              />
            ) : (
              <span className="text-xs font-medium">
                {post.platform.slice(0, 2)}
              </span>
            )}
          </span>
        )}
        <div className="flex min-w-0 flex-col gap-0.5">
          <p className="text-sm font-medium">{post.title}</p>
          <p className="text-xs text-tertiary-foreground">
            {post.format} · {post.account}
          </p>
        </div>
      </div>

      <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
        {/* The label carries which of the three this is, so the value can be
            the date and nothing else. "Published / 18 Aug 2026, 08:20" and
            "Scheduled / Friday 21 Aug, 09:00" read as one row of the same
            kind, which is what lets someone scan a column of these. */}
        <Fact label={dateLabel(t, post)}>
          {post.publishedOn ? (
            <>
              {post.publishedOn}
              {post.publishedAgo && (
                <span className="text-tertiary-foreground">
                  {' '}
                  · {post.publishedAgo}
                </span>
              )}
            </>
          ) : (
            <span className="text-secondary-foreground">
              {post.scheduledFor ?? t('analytics.post.noDateSet')}
            </span>
          )}
        </Fact>
        {post.campaign && (
          <Fact label={t('analytics.post.campaign')}>{post.campaign}</Fact>
        )}
      </dl>
    </Card>
  )
}

/** Published, or the nearest true thing to it. */
function dateLabel(t: TFunction, post: PostIdentity): string {
  if (post.publishedOn) return t('analytics.post.published')
  return post.scheduledFor
    ? t('analytics.post.scheduled')
    : t('analytics.post.notScheduled')
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <dt className="text-xs text-tertiary-foreground">{label}</dt>
      <dd className="text-sm">{children}</dd>
    </div>
  )
}

/**
 * What happened to the post: how fast it took off, every figure it reported,
 * the picked one drawn over its life, and what we make of it.
 *
 * The lead sentence is about pace because that is the question a single post
 * raises and a total cannot answer — did it take off, and is it done? It is
 * left out rather than guessed when either half-life is missing.
 *
 * The reading is one dropdown for the one chart, beside its title. A switch
 * per tile would be six controls for one picture.
 */
export function PostWhatHappened({ view }: { view: PostPerformanceView }) {
  const { t } = useTranslation()
  const platform = usePlatformCatalog().resolve(view.post.platform)
  const pinterest = platform?.zernioId === PINTEREST
  const [picked, setPicked] = useState<MeasureId | null>(null)
  const [reading, setReading] = useState<PostSeriesReading>('total')

  if (view.maturity === 'unpublished') {
    return (
      <Card title={t('analytics.post.title')}>
        <NotYet title={t('analytics.post.unpublishedTitle')}>
          {t('analytics.post.unpublishedBody')}
        </NotYet>
      </Card>
    )
  }

  // Published, and the platform has said nothing back. Distinct from earning
  // nothing, and the card has to say which: a grid of zeroes here would be a
  // picture of a failed post rather than of a slow API.
  if (view.metrics.length === 0) {
    return (
      <Card title={t('analytics.post.title')} qualifier={window_(t, view)}>
        <NotYet title={t('analytics.post.silentTitle')}>
          {t('analytics.post.silentBody')}
        </NotYet>
        <Foot view={view} />
      </Card>
    )
  }

  const tiles = orderedMetrics(view.metrics)
  // Falls back rather than resetting, as on the campaign: Reach when it was
  // reported, else whatever leads the row.
  const metric = tiles.find((m) => m.measure === picked) ?? tiles[0]
  // A pin is found for months, so while it is still earning the line says
  // how long pins usually take rather than how this one compares so far.
  const lead =
    pinterest &&
    view.maturity === 'counting' &&
    view.pace?.typicalHalfLife &&
    view.ageHours > 0
      ? t('pinterest.analytics.pace', {
          age: spanOf(t, view.ageHours),
          typical: spanOf(t, view.pace.typicalHalfLife),
        })
      : paceSentence(t, view.pace, view.maturity === 'counting')
  const insights = [
    bandInsight(t, metric),
    percentileInsight(t, view),
    ...view.insights,
  ].filter((i): i is Insight => i !== null)

  return (
    <Card title={t('analytics.post.title')} qualifier={window_(t, view)}>
      {/* The card's headline, as wireframe A has it: the one sentence about
          the post as a whole, above the figures it is drawn from. */}
      {lead && (
        <p className="font-display text-xl text-foreground">
          <Emphasised text={lead} phrase={paceSpan(t, view.pace)} />
        </p>
      )}

      {/*
        Six across once the card is wide enough to hold a label and a figure
        on one line each, then three, then two. A wrapping row rather than a
        grid, so a last row that comes up short stretches across the card
        instead of leaving a hole.
      */}
      <div className="@container">
        <div className="flex flex-wrap gap-2">
          {tiles.map((m) => (
            <PostMeasureTile
              key={m.measure}
              metric={m}
              points={sparkline(view, m.measure)}
              selected={m.measure === metric.measure}
              onSelect={() => setPicked(m.measure)}
              className={cn('grow', tileBasis(tiles.length))}
            />
          ))}
        </div>
      </div>

      <MeasureChart
        view={view}
        metric={metric}
        reading={reading}
        onReading={setReading}
      />

      {/* Wireframe E: the band, the chips and the lead sentence are missing
          for one reason, so the card says it once rather than looking
          unfinished. The threshold is the server's, and not ours to quote. */}
      {view.compared && noBaseline(tiles, view.typical) && (
        <Basis>
          {t('analytics.post.noBaselineBasis', {
            platform: platform?.name ?? view.post.platform,
          })}
        </Basis>
      )}

      {insights.length > 0 && (
        <ul className="mt-1 flex flex-col gap-2">
          {insights.map((insight) => (
            <li key={insight.id}>
              <InsightLine insight={insight} />
            </li>
          ))}
        </ul>
      )}

      {/* What a pin has no figure for, named rather than drawn as zero. */}
      {pinterest && (
        <p className="flex flex-wrap items-center gap-1.5 text-xs text-tertiary-foreground">
          <span>{t('pinterest.analytics.notReported')}</span>
          {(['reach', 'outboundClicks', 'comments', 'shares'] as const).map(
            (m) => (
              <Chip key={m}>{t(`pinterest.analytics.measures.${m}`)}</Chip>
            ),
          )}
        </p>
      )}

      <Foot view={view} />
    </Card>
  )
}

/**
 * A sentence with the phrase it turns on in bold. Found in the sentence as
 * written rather than marked up in the catalogue, so every language's order
 * holds; a sentence without the phrase (a pin's) is set plain.
 */
function Emphasised({ text, phrase }: { text: string; phrase: string | null }) {
  const at = phrase ? text.indexOf(phrase) : -1
  if (!phrase || at < 0) return text
  return (
    <>
      {text.slice(0, at)}
      <strong className="font-semibold">{phrase}</strong>
      {text.slice(at + phrase.length)}
    </>
  )
}

/** The picked measure's chart: its title, its key, the reading, the plot. */
function MeasureChart({
  view,
  metric,
  reading,
  onReading,
}: {
  view: PostPerformanceView
  metric: PostMetric
  reading: PostSeriesReading
  onReading: (reading: PostSeriesReading) => void
}) {
  const { t } = useTranslation()
  const { measure } = metric
  // With no history at all there is only the total to draw, whatever reading
  // was left on from another measure — so the title, the key and the switch
  // all say the total, and the switch waits for a measure that has a shape.
  const noHistory = READINGS.every((r) => postSeries(view, measure, r) === null)
  const shown: PostSeriesReading = noHistory ? 'total' : reading
  const { mode, interval } = readingShape(shown)
  const cumulative = mode === 'cumulative'
  const points = postSeries(view, measure, shown)
  const format = (v: number) => formatMeasure(t, measure, v)
  const integer = MEASURES[measure].format === 'count'
  const formatLevel = (v: number, step: number) =>
    formatAxisValue(t, measure, v, step)

  // The band is the server's usual range at each age, behind the running total
  // only: a per-hour column has no "usual" the curve can speak for. The rate
  // has none over time and is held against its range at the post's age, flat.
  const rate = measure === 'engagement_rate'
  const curve = rate
    ? undefined
    : view.typical.find((c) => c.measure === measure)?.points
  const flatBand =
    rate && metric.expected
      ? { ...metric.expected, mid: metric.typical }
      : undefined
  const hasBand = cumulative && points !== null && Boolean(curve ?? flatBand)

  return (
    <div className="mt-2 flex flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <h3 className="font-display text-base font-medium">
          {chartTitle(t, measure, shown)}
        </h3>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <Legend bars={!cumulative} interval={interval} band={hasBand} />
          <TextSelect
            variant="button"
            size="sm"
            ariaLabel={t('analytics.post.reading')}
            value={shown}
            disabled={noHistory}
            onValueChange={(value) => onReading(value as PostSeriesReading)}
            elements={[
              { id: 'total', displayValue: t('analytics.post.readingTotal') },
              { id: 'hour', displayValue: t('analytics.post.readingHour') },
              { id: 'day', displayValue: t('analytics.post.readingDay') },
            ]}
            className="shrink-0"
          />
        </div>
      </div>

      {points === null ? (
        // Nothing recorded how this arrived — a post published before the
        // sweep started, older than the snapshots are kept, or a platform that
        // only ever hands back a current total. The figure is still true, so it
        // is drawn where it stands: one dot, at the post's age.
        <div className="flex flex-col gap-1.5">
          <PostHistoryChart
            points={[]}
            mode="cumulative"
            interval="hour"
            ageHours={view.ageHours}
            ticks={hourTicks(t, view.ageHours)}
            fromZero={startsAtZero(measure)}
            endValue={metric.value}
            integer={integer}
            formatValue={format}
            formatLevel={formatLevel}
          />
          <Basis>
            {t('analytics.post.noHistoryBasis', {
              measure: measureCopy(t, measure).label,
            })}
          </Basis>
        </div>
      ) : rate && !cumulative && peak(points) === 0 ? (
        // Only the rate, and only per bucket: on a small post no single hour
        // reaches enough people to divide, so every bucket falls under the
        // floor. Drawing that as a flat axis would be a picture of a post
        // nobody engaged with, when the rate is in the tile above.
        <div className="flex flex-col gap-2">
          <EmptyChart
            label={
              interval === 'hour'
                ? t('analytics.post.noHourReached')
                : t('analytics.post.noDayReached')
            }
          />
          <Basis>{t('analytics.post.tryTheDay')}</Basis>
        </div>
      ) : (
        <div className="flex flex-col gap-1.5">
          <PostHistoryChart
            points={points}
            mode={mode}
            interval={interval}
            ageHours={view.ageHours}
            ticks={hourTicks(t, view.ageHours)}
            band={curve}
            flatBand={flatBand}
            fromZero={startsAtZero(measure)}
            integer={integer}
            formatValue={format}
            formatLevel={formatLevel}
          />
        </div>
      )}
    </div>
  )
}

/**
 * The chart's own name, which changes with the reading: "Cumulative reach",
 * "Reach per hour", "Reach per day". The rate's running reading is just its
 * name — "cumulative engagement rate" is the quantity that doesn't exist.
 *
 * Whole phrases with the measure put in, never a reading word stuck onto a
 * lower-cased label: casing and word order are the language's business.
 */
function chartTitle(
  t: TFunction,
  measure: MeasureId,
  reading: PostSeriesReading,
): string {
  const copy = measureCopy(t, measure)
  if (reading === 'hour') {
    return t('analytics.post.chartPerHour', { measure: copy.label })
  }
  if (reading === 'day') {
    return t('analytics.post.chartPerDay', { measure: copy.label })
  }
  return measure === 'engagement_rate' ? copy.label : copy.periodLabel
}

/** The key above the plot: this post, and the range it is held against. */
function Legend({
  bars,
  interval,
  band,
}: {
  bars: boolean
  interval: 'hour' | 'day'
  band: boolean
}) {
  const { t } = useTranslation()
  return (
    <ul className="flex flex-wrap items-center gap-3 text-xs text-tertiary-foreground">
      <li className="flex items-center gap-1.5">
        {bars ? (
          <span
            className="h-2.5 w-1.5 rounded-[1px] bg-quaternary-foreground"
            aria-hidden
          />
        ) : (
          <span className="h-0.5 w-4 rounded-full bg-foreground" aria-hidden />
        )}
        {!bars
          ? t('analytics.post.legendThisPost')
          : interval === 'hour'
            ? t('analytics.post.legendEachHour')
            : t('analytics.post.legendEachDay')}
      </li>
      {band && (
        <li className="flex items-center gap-1.5">
          <span className="h-2.5 w-4 rounded-[2px] bg-quaternary" aria-hidden />
          {t('analytics.post.legendUsualAtAge')}
        </li>
      )}
    </ul>
  )
}

/**
 * When the numbers last moved, and whether they are still moving — one line,
 * the provenance of everything above it.
 */
function Foot({ view }: { view: PostPerformanceView }) {
  const { t } = useTranslation()
  const note = countingNote(t, view.maturity === 'counting', view.pace)
  const parts = [
    view.lastRefreshedAt
      ? t('analytics.post.updated', { when: view.lastRefreshedAt })
      : null,
    note,
  ].filter((p): p is string => p !== null)
  if (parts.length === 0) return null
  return <Basis>{parts.join(' · ')}</Basis>
}

/**
 * The span the figures cover, as the header's qualifier — "first 70 hours".
 *
 * *First* is what says the window starts at publication rather than being a
 * lens someone chose.
 */
function window_(t: TFunction, view: PostPerformanceView): string | undefined {
  return view.measuredOver
    ? t('analytics.post.window', { span: view.measuredOver })
    : undefined
}

/**
 * How wide a tile starts, by how many there are and how wide the card is.
 * Every tile grows into what is left, so a row with fewer in it fills the
 * card rather than leaving a slot empty. `basis-0` puts them all on one line.
 */
function tileBasis(count: number): string {
  const half = 'basis-[calc(50%-0.3rem)]'
  if (count <= 3) return 'basis-0'
  if (count === 4) return cn(half, '@xl:basis-0')
  if (count <= 6) {
    return cn(half, '@xl:basis-[calc(33.33%-0.35rem)]', '@3xl:basis-0')
  }
  return cn(half, '@xl:basis-[calc(25%-0.4rem)]', '@4xl:basis-0')
}

/** The running total a tile previews, as the sparkline's points. */
function sparkline(view: PostPerformanceView, measure: MeasureId) {
  const points = postSeries(view, measure, 'total')
  return points ? points.map((p) => ({ date: p.at, value: p.value })) : null
}

/**
 * The tiles, in order.
 *
 * Anything the order doesn't name goes on the end rather than being dropped: a
 * measure this file hasn't been taught about is still a figure the platform
 * reported, and silently losing it is the one failure mode a fixed list has.
 */
function orderedMetrics(metrics: PostMetric[]): PostMetric[] {
  const known = MEASURE_ORDER.map((measure) =>
    metrics.find((m) => m.measure === measure),
  ).filter((m): m is PostMetric => m !== undefined)
  return [
    ...known,
    ...metrics.filter((m) => !MEASURE_ORDER.includes(m.measure)),
  ]
}

const READINGS: PostSeriesReading[] = ['total', 'hour', 'day']

/**
 * The tallest bucket drawn. Not seeded with zero: a stretch of revisions is
 * all below the baseline, and its peak is the least negative of them.
 */
function peak(points: PostSeriesPoint[]): number {
  return points.length > 0 ? Math.max(...points.map((p) => p.value)) : 0
}

/**
 * The rank, as a finding rather than a figure.
 *
 * "1,240 impressions" is unreadable without a frame of reference; "better than
 * 88% of your posts" is legible to someone who has never opened an analytics
 * screen, and it works from week two rather than needing an industry benchmark
 * nobody has. It is an insight and not a tile because it is a claim about the
 * post as a whole rather than a measure of it — and because a claim is the one
 * beat allowed to carry a tone mark.
 *
 * Derived here rather than carried on the view, so the wording and the
 * threshold live in one place.
 */
function percentileInsight(
  t: TFunction,
  view: PostPerformanceView,
): Insight | null {
  if (view.percentile === null) return null
  return {
    id: 'percentile',
    tone:
      view.percentile >= 75
        ? 'positive'
        : view.percentile <= 25
          ? 'negative'
          : 'neutral',
    text: t('analytics.post.percentile', { percentile: view.percentile }),
    basis: view.sample
      ? t('analytics.post.percentileBasis', { count: view.sample })
      : undefined,
  }
}
