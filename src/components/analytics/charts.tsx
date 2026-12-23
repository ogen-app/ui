import { LinePath } from '@visx/shape'
import { useTranslation } from 'react-i18next'
import { cn } from '@/lib'
import {
  extent,
  formatDay,
  formatHours,
  shortWeekdays,
  type Direction,
} from './format'
import { axisTicks, buildScale, Plot, PlotFocus, PLOT_HEIGHT } from './plot'
import { bandAt, bucketSpan, totalAt } from './postHistory'
import type {
  Point,
  PostInterval,
  PostSeriesMode,
  PostSeriesPoint,
  PostTypicalPoint,
  Publication,
} from './types'

/**
 * The charts, hand-rolled in SVG.
 *
 * There is no charting library in this repo and these don't justify adding
 * one: every shape here is a polyline, a band or a grid of rectangles, and
 * rolling them keeps the colours on semantic tokens instead of a library's own
 * palette. They take pre-shaped data and draw it — no scales to configure, no
 * axes to theme, nothing to tree-shake.
 *
 * All of them scale by `viewBox` with `preserveAspectRatio="none"` on the
 * plotting layer, so a chart fills whatever box it is given.
 */

const PAD = 2

function path(
  points: Point[],
  min: number,
  max: number,
  w: number,
  h: number,
  step = false,
): string {
  if (points.length === 0) return ''
  const span = max - min
  const dx = points.length === 1 ? 0 : w / (points.length - 1)
  return points
    .map((p, i) => {
      const x = (i * dx).toFixed(2)
      const y = (h - PAD - ((p.value - min) / span) * (h - PAD * 2)).toFixed(2)
      if (i === 0) return `M${x},${y}`
      return step ? `H${x} V${y}` : `L${x},${y}`
    })
    .join(' ')
}

/** A bare line, no axes, sized by its container. For inline use in a tile. */
export function Sparkline({
  points,
  direction = 'flat',
  step = false,
  className,
}: {
  points: Point[]
  /** Colours the line by whether the movement was good news. */
  direction?: Direction | 'neutral'
  /**
   * Drawn as a staircase — for a post's running total, where a reading holds
   * until the next one and a slope would draw arrivals nobody saw.
   */
  step?: boolean
  className?: string
}) {
  const { min, max } = extent([points])
  const stroke =
    direction === 'up'
      ? 'stroke-positive'
      : direction === 'down'
        ? 'stroke-negative'
        : 'stroke-tertiary-foreground'

  return (
    <svg
      viewBox="0 0 100 24"
      preserveAspectRatio="none"
      className={cn('h-6 w-full overflow-visible', className)}
      aria-hidden
    >
      <path
        d={path(points, min, max, 100, 24, step)}
        fill="none"
        strokeWidth={1.5}
        vectorEffect="non-scaling-stroke"
        className={stroke}
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </svg>
  )
}

/**
 * A `Sparkline` for a measure that is drawn as columns.
 *
 * The tile has to preview the chart it opens. A line inside the engagement-rate
 * tile above a column chart is the same quantity drawn two ways on one card,
 * and the reader has to work out that they are the same thing before they can
 * read either.
 */
export function Sparkbars({
  points,
  direction = 'flat',
  className,
}: {
  points: Point[]
  direction?: Direction | 'neutral'
  className?: string
}) {
  const W = 100
  const H = 24
  const { max } = extent([points, [{ date: '', value: 0 }]])
  const top = max * 1.06 || 1
  const slot = W / Math.max(points.length, 1)
  const barWidth = Math.max(0.5, slot * 0.62)
  const fill =
    direction === 'up'
      ? 'fill-positive'
      : direction === 'down'
        ? 'fill-negative'
        : 'fill-tertiary-foreground'

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio="none"
      // Held back to roughly the ink of the sparklines beside it. Twenty-eight
      // filled bars carry far more colour than a 1.5px stroke, so at full
      // strength the one tile drawn as columns shouts across a row where every
      // tile is meant to be equally readable.
      opacity={0.55}
      className={cn('h-6 w-full', className)}
      aria-hidden
    >
      {points.map((point, i) => {
        const height = Math.max(0.5, (point.value / top) * H)
        return (
          <rect
            key={point.date || i}
            x={i * slot + (slot - barWidth) / 2}
            y={H - height}
            width={barWidth}
            height={height}
            className={fill}
          />
        )
      })}
    </svg>
  )
}

/**
 * The temporal axis, drawn as **progress**: the running total from the start of
 * the window to today, the same stretch a window ago ghosted behind it, and the
 * range we expected to land in.
 *
 * Both series arrive already accumulated (see `accumulate`), which is what
 * makes the band drawable at all — the band is a period *total*, and against a
 * per-day line it is off by a factor of the number of days, so the line ends up
 * pressed flat along the bottom of an apparently empty box. Accumulated, the
 * two share a unit and the band becomes a cone: nothing is unusual on day one,
 * and the room to be unusual widens as the window fills.
 *
 * The band is still the load-bearing part. Two lines say *different*; a line
 * leaving its cone says *unusual*, and only the second is worth interrupting
 * someone for.
 */
export function TrendChart({
  series,
  previousSeries,
  band,
  bandShape = 'cone',
  target,
  endLabel,
  tickCount,
  publications,
  formatValue = String,
  previousLabel,
  className,
}: {
  /** Cumulative for a flow measure; the daily level for a level measure. */
  series: Point[]
  previousSeries?: Point[]
  /** Where the window normally *ends up*, in the same unit as the series. */
  band?: { low: number; high: number }
  /**
   * How the expectation is drawn. A **cone** for a running total — nothing is
   * unusual on day one, and the room to be unusual widens as the window fills.
   * A **flat** band for a measure that stands at a level rather than
   * accumulating, where the range applies just as much on the first day as on
   * the last.
   */
  bandShape?: 'cone' | 'flat'
  /** A line the series is aiming at, e.g. a goal's target. */
  target?: number
  /**
   * What the last tick is called. The rest are dates read off the series —
   * "Today" is the one label a date can't carry, because a screenshot of it
   * taken next week would still say today.
   */
  endLabel?: string
  /** Roughly how many date ticks to draw. 0 turns the row off entirely. */
  tickCount?: number
  /** When posts went out. Drawn between the plot and the dates. */
  publications?: Publication[]
  /**
   * How a value reads in the hover card. Left as `String` the chart would put
   * `0.0412` where the tile above it says `4.1%`, which is the same measure
   * disagreeing with itself one line apart.
   */
  formatValue?: (value: number) => string
  /**
   * What the ghosted line is called, in the card that names both. Defaults to
   * the same words the legend uses when the caller has no anchor date to name.
   */
  previousLabel?: string
  className?: string
}) {
  const { t } = useTranslation()
  const bandPoints: Point[] = band
    ? [
        { date: '', value: band.low },
        { date: '', value: band.high },
      ]
    : []
  // Headroom above the target, or a target the series hasn't reached sits flat
  // against the top edge and reads as a border rather than a line to clear.
  const targetPoints: Point[] =
    target === undefined ? [] : [{ date: '', value: target * 1.08 }]
  const scale = buildScale(
    [series, previousSeries ?? [], bandPoints, targetPoints],
    PLOT_HEIGHT,
    { floor: bandShape === 'cone' },
  )
  const ticks = dateTicks(series, tickCount, endLabel)

  return (
    <div className={cn('relative w-full', className)}>
      <Plot
        count={series.length}
        align="point"
        label={t('analytics.charts.trendAria')}
        scale={scale}
        tooltip={(i) => {
          const point = series[i]
          if (!point) return null
          const before = previousSeries?.[i]
          return (
            <div className="flex flex-col gap-0.5">
              <span className="text-tertiary-foreground">
                {formatDay(point.date)}
              </span>
              <span className="font-medium tabular-nums">
                {formatValue(point.value)}
              </span>
              {before && (
                <span className="text-tertiary-foreground tabular-nums">
                  {formatValue(before.value)} ·{' '}
                  {previousLabel ?? t('analytics.charts.legendStretchBefore')}
                </span>
              )}
            </div>
          )
        }}
      >
        {({ width, height, x, y, active }) => (
          <>
            {/*
              Drawn first, so the band, the target and the line all pass over
              them. A gridline that competes with the data is worse than no
              gridline — these exist only so a bend in the line can be given a
              date without counting pixels from the left edge.
            */}
            {ticks.slice(1, -1).map((tick) => (
              <line
                key={tick.index}
                x1={tick.fraction * width}
                x2={tick.fraction * width}
                y1={0}
                y2={height}
                strokeWidth={1}
                className="stroke-quaternary"
              />
            ))}

            {band &&
              (bandShape === 'cone' ? (
                <path
                  d={`M0,${y(0)} L${width},${y(band.high)} L${width},${y(band.low)} Z`}
                  className="fill-quaternary"
                  opacity={0.55}
                />
              ) : (
                <rect
                  x={0}
                  y={y(band.high)}
                  width={width}
                  height={Math.max(1, y(band.low) - y(band.high))}
                  className="fill-quaternary"
                  opacity={0.55}
                />
              ))}

            {target !== undefined && (
              <line
                x1={0}
                x2={width}
                y1={y(target)}
                y2={y(target)}
                strokeWidth={1.5}
                strokeDasharray="4 3"
                className="stroke-tertiary-foreground"
              />
            )}

            {previousSeries && previousSeries.length > 0 && (
              <LinePath<Point>
                data={previousSeries}
                x={(_, i) => x(i)}
                y={(d) => y(d.value)}
                strokeWidth={1.5}
                strokeDasharray="1 3"
                className="stroke-quinary-foreground"
                fill="none"
              />
            )}

            <LinePath<Point>
              data={series}
              x={(_, i) => x(i)}
              y={(d) => y(d.value)}
              strokeWidth={2}
              className="stroke-foreground"
              fill="none"
              strokeLinejoin="round"
              strokeLinecap="round"
            />

            {active !== null && series[active] && (
              <PlotFocus x={x(active)} y={y(series[active].value)} />
            )}
          </>
        )}
      </Plot>

      <PublicationRail
        series={series}
        publications={publications}
        align="point"
      />
      <TickRow ticks={ticks} />
    </div>
  )
}

/**
 * A day at a time, each column standing on its own.
 *
 * For a quantity that is re-derived every day rather than carried forward: an
 * engagement rate on Tuesday and one on Wednesday are two separate answers to
 * the same question, and a line between them draws a continuity that isn't
 * there. Columns also make the gaps visible — a day with nothing published has
 * no rate, and a line would happily bridge straight over it.
 *
 * The baseline is zero and not negotiable. A column is read by its area, so a
 * cropped axis exaggerates every difference on the chart; that is what the
 * usual-range band is for instead.
 */
export function ColumnChart({
  series,
  band,
  endLabel,
  tickCount,
  publications,
  formatValue = String,
  className,
}: {
  /** The level on each day, not a running total. */
  series: Point[]
  /** Where this measure normally sits, day to day. */
  band?: { low: number; high: number }
  endLabel?: string
  tickCount?: number
  /** When posts went out. Drawn between the plot and the dates. */
  publications?: Publication[]
  /** How a value reads in the hover card. See {@link TrendChart}. */
  formatValue?: (value: number) => string
  className?: string
}) {
  const { t } = useTranslation()
  const bandPoints: Point[] = band
    ? [
        { date: '', value: band.low },
        { date: '', value: band.high },
      ]
    : []
  // The baseline is zero and not negotiable — a column is read by its area, so
  // a cropped axis exaggerates every difference on the chart. Headroom on top,
  // or the tallest column ends flush against the edge and reads as clipped.
  const scale = buildScale([series, bandPoints], PLOT_HEIGHT, {
    floor: true,
    headroom: 1.06,
  })
  // Labels sit over the middle of their column, not over the edge of the slot
  // it stands in — a column *is* a day, where a point on a line only marks one.
  const ticks = dateTicks(series, tickCount, endLabel).map((tick) => ({
    ...tick,
    fraction: (tick.index + 0.5) / series.length,
  }))

  return (
    <div className={cn('relative w-full', className)}>
      <Plot
        count={series.length}
        align="slot"
        label={t('analytics.charts.columnsAria')}
        scale={scale}
        tooltip={(i) => {
          const point = series[i]
          if (!point) return null
          return (
            <div className="flex flex-col gap-0.5">
              <span className="text-tertiary-foreground">
                {formatDay(point.date)}
              </span>
              <span className="font-medium tabular-nums">
                {formatValue(point.value)}
              </span>
            </div>
          )
        }}
      >
        {({ width, x, y, slot, active }) => {
          // Capped as well as proportional. A two-day window with no cap draws
          // two slabs a third of the chart wide, which reads as a diagram of
          // something rather than as two days of a rate.
          const barWidth = Math.max(1, Math.min(slot * 0.68, 40))
          return (
            <>
              {band && (
                <rect
                  x={0}
                  y={y(band.high)}
                  width={width}
                  height={Math.max(1, y(band.low) - y(band.high))}
                  className="fill-quaternary"
                  opacity={0.55}
                />
              )}

              {series.map((point, i) => (
                <rect
                  key={point.date || i}
                  x={x(i) - barWidth / 2}
                  y={y(point.value)}
                  width={barWidth}
                  height={Math.max(0, y(0) - y(point.value))}
                  // Beige, not ink. Twenty-eight columns at full contrast make
                  // the chart the loudest thing on the card, when what it is
                  // there to support is the figure above it — and the band
                  // edges have to stay readable *over* the bars.
                  className={
                    i === active
                      ? 'fill-tertiary-foreground'
                      : 'fill-quaternary-foreground'
                  }
                />
              ))}

              {/*
                The edges of the band, drawn over the columns. The filled band
                behind them is hidden wherever a column stands in front of it,
                which is everywhere that matters — and "is today's rate inside
                the range" is the entire question this chart is asked.
              */}
              {band &&
                [band.low, band.high].map((value) => (
                  <line
                    key={value}
                    x1={0}
                    x2={width}
                    y1={y(value)}
                    y2={y(value)}
                    strokeWidth={1}
                    strokeDasharray="3 3"
                    className="stroke-quinary-foreground"
                  />
                ))}
            </>
          )
        }}
      </Plot>

      <PublicationRail
        series={series}
        publications={publications}
        align="slot"
      />
      <TickRow ticks={ticks} />
    </div>
  )
}

/**
 * The chart's frame with nothing in it.
 *
 * Holds the space a chart will occupy so the card keeps its shape while the
 * platforms are still reporting — the alternative is a card that grows a chart
 * under the reader an hour later, which reads as the page having changed its
 * mind. Dashed and empty rather than an axis with a flat line across it: a line
 * along the floor is a picture of *nothing happened*, and what is true is
 * *nothing has come back yet*.
 */
export function EmptyChart({
  label,
  className,
}: {
  /** Defaults to the generic line — a caller with a reason should give it. */
  label?: string
  className?: string
}) {
  const { t } = useTranslation()
  label ??= t('analytics.charts.empty')
  return (
    <div
      className={cn(
        'flex h-44 w-full items-center justify-center rounded-md border border-dashed border-quinary',
        className,
      )}
    >
      <span className="text-xs text-tertiary-foreground">{label}</span>
    </div>
  )
}

/**
 * The publications the rail will actually draw, given the window a chart covers.
 *
 * Exported because the legend has to be decided on the same set: a key reading
 * "a post went out" above a chart whose window contains none is a small lie, and
 * it is told exactly when the reader has narrowed the period to look closely.
 *
 * Outside the window is dropped rather than clamped to an edge — a mark on the
 * first day that means "some time before this" is a wrong answer wearing a
 * precise one's clothes.
 */
export function publicationsWithin(
  series: Point[],
  publications?: Publication[],
): Publication[] {
  if (!publications || series.length < 2) return []
  const dates = new Set(series.map((point) => point.date))
  return publications.filter((publication) => dates.has(publication.date))
}

/**
 * When posts went out, on the same timeline the chart above was drawn on.
 *
 * The chart says *something moved on the 6th*. Only this says *because two posts
 * went out on the 5th* — and without it every bend is equally likely to be a
 * post, a re-share, or a platform recounting yesterday. It is the x-axis
 * annotated rather than a second picture, which is why it sits inside the chart
 * between the plot and the dates instead of being a card of its own: a mark here
 * means nothing except against the line it is under.
 *
 * **One mark per post, not per day.** A day that published three posts and a day
 * that published one are the difference between a burst and a routine, and
 * flattening them into one identical mark would hide the thing most likely to
 * explain the bend. They spread across the day's own slot, so three marks
 * clustered still read as one day.
 *
 * **No colour and no height.** A mark is a fact — this went out — and every
 * status mark on these surfaces is a claim. Sizing the marks by what the posts
 * earned would turn the rail into a second chart competing with the one above
 * it, drawn on a scale nothing declares.
 */
export function PublicationRail({
  series,
  publications,
  align,
  className,
}: {
  /** The series the chart above was drawn from — the rail borrows its dates. */
  series: Point[]
  publications?: Publication[]
  /**
   * How the chart above places a day. A line puts its points *on* the edges,
   * so day `i` sits at `i / (n - 1)`; columns own a slot, so day `i` sits at its
   * middle. A rail that used one rule for both would drift half a day out at one
   * end of the chart, which is exactly the kind of quiet wrongness that makes
   * someone attribute a bend to the wrong post.
   */
  align: 'point' | 'slot'
  className?: string
}) {
  const { t } = useTranslation()

  if (!publications || publications.length === 0 || series.length < 2)
    return null

  const index = new Map(series.map((point, i) => [point.date, i]))
  const days = new Map<number, Publication[]>()
  for (const publication of publications) {
    const i = index.get(publication.date)
    if (i === undefined) continue
    days.set(i, [...(days.get(i) ?? []), publication])
  }
  if (days.size === 0) return null

  const slot = 100 / series.length
  const total = [...days.values()].reduce((sum, posts) => sum + posts.length, 0)

  return (
    <div
      className={cn('relative h-3', className)}
      role="img"
      aria-label={t('analytics.charts.publicationsAria', { count: total })}
    >
      {[...days.entries()].map(([i, posts]) => {
        const centre =
          align === 'slot' ? (i + 0.5) * slot : (i / (series.length - 1)) * 100
        return posts.map((publication, k) => {
          // Spread around the day's centre, so a day with three posts reads as a
          // cluster on that day rather than as three days.
          const offset =
            (k - (posts.length - 1) / 2) * Math.min(slot * 0.5, 1.4)
          return (
            <span
              key={publication.id}
              title={
                publication.account
                  ? t('analytics.charts.publicationMark', {
                      title: publication.title,
                      account: publication.account,
                    })
                  : publication.title
              }
              className="absolute top-0 h-2.5 w-[1.5px] bg-tertiary-foreground"
              style={{
                left: `${Math.max(0, Math.min(100, centre + offset))}%`,
              }}
            />
          )
        })
      })}
    </div>
  )
}

/** The dated labels under a chart. Shared, so both charts date the same way. */
function TickRow({
  ticks,
}: {
  ticks: { index: number; fraction: number; label: string }[]
}) {
  if (ticks.length === 0) return null
  return (
    <div className="relative h-4">
      {ticks.map((tick) => (
        <span
          key={tick.index}
          className="absolute top-0 whitespace-nowrap text-xs text-tertiary-foreground"
          // Anchored by position rather than by being first or last: a label
          // that sits on the edge would hang off the chart, and one that sits
          // a quarter in — which is where the last column of a two-day window
          // is — has to stay over the thing it names.
          style={
            tick.fraction <= 0.02
              ? { left: 0 }
              : tick.fraction >= 0.98
                ? { right: 0 }
                : {
                    left: `${tick.fraction * 100}%`,
                    transform: 'translateX(-50%)',
                  }
          }
        >
          {tick.label}
        </span>
      ))}
    </div>
  )
}

/**
 * Evenly spaced ticks, labelled with the dates they actually fall on.
 *
 * Named days rather than "the period before" or a bare index — the same rule
 * the comparison header follows. Someone will screenshot this into a client
 * deck, and a chart whose x-axis reads "start" to "today" is undateable the
 * moment it leaves the screen.
 */
function dateTicks(
  series: Point[],
  count = 5,
  endLabel?: string,
): { index: number; fraction: number; label: string }[] {
  if (count < 2 || series.length < 2) return []
  const n = Math.min(count, series.length)
  const step = (series.length - 1) / (n - 1)
  return Array.from({ length: n }, (_, i) => {
    const index = Math.round(i * step)
    const point = series[index]
    return {
      index,
      fraction: index / (series.length - 1),
      label: i === n - 1 && endLabel ? endLabel : formatDay(point.date),
    }
  })
}

const STROKE_TONE: Record<1 | 2 | 3 | 4 | 5, string> = {
  1: 'stroke-chart-1',
  2: 'stroke-chart-2',
  3: 'stroke-chart-3',
  4: 'stroke-chart-4',
  5: 'stroke-chart-5',
}

export const FILL_TONE: Record<1 | 2 | 3 | 4 | 5, string> = {
  1: 'bg-chart-1',
  2: 'bg-chart-2',
  3: 'bg-chart-3',
  4: 'bg-chart-4',
  5: 'bg-chart-5',
}

/**
 * Several sleeves on one pair of axes.
 *
 * A stack of separate sparklines is the wrong shape for this: each one scales
 * to its own range, so a sleeve earning a tenth of another draws an identical
 * line, and the comparison the section exists for is the one thing the reader
 * cannot do. One shared scale is the whole point — carousels sitting above
 * video has to *look* like carousels sitting above video.
 */
export function MultiSeriesChart({
  series,
  className,
}: {
  series: {
    id: string
    label: string
    tone: 1 | 2 | 3 | 4 | 5
    points: Point[]
  }[]
  className?: string
}) {
  const { t } = useTranslation()
  const W = 640
  const H = 140
  const { min, max } = extent([
    ...series.map((s) => s.points),
    [{ date: '', value: 0 }],
  ])

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio="none"
      className={cn('h-32 w-full', className)}
      role="img"
      aria-label={t('analytics.charts.sleevesAria', {
        sleeves: series.map((s) => s.label).join(', '),
      })}
    >
      {series.map((s) => (
        <path
          key={s.id}
          d={path(s.points, min, max, W, H)}
          fill="none"
          strokeWidth={1.75}
          vectorEffect="non-scaling-stroke"
          className={STROKE_TONE[s.tone]}
          strokeLinejoin="round"
          strokeLinecap="round"
        />
      ))}
    </svg>
  )
}

/** `09`, `18` — the hour as the grid's tooltips write it. */
function pad(hour: number): string {
  return String(hour).padStart(2, '0')
}

/** The 7×24 grid behind "when does our audience actually show up". */
export function Heatmap({
  grid,
  className,
}: {
  /** Seven rows, Monday first; 24 columns; each cell 0–1. */
  grid: number[][]
  className?: string
}) {
  const { t, i18n } = useTranslation()
  const days = shortWeekdays(i18n.language)
  return (
    <div className={cn('flex flex-col gap-1', className)}>
      <div className="flex gap-1 pl-8">
        {Array.from({ length: 24 }, (_, h) => (
          <span
            key={h}
            // Every sixth hour only, and centred over its column by overflowing
            // it: a column can be narrower than the figure.
            className="flex min-w-0 flex-1 justify-center text-xs text-tertiary-foreground"
          >
            {h % 6 === 0 ? h : ''}
          </span>
        ))}
      </div>
      {grid.map((row, d) => (
        <div key={days[d]} className="flex items-center gap-1">
          <span className="w-7 shrink-0 text-xs text-secondary-foreground">
            {days[d]}
          </span>
          {row.map((cell, h) => (
            <div
              key={h}
              className="h-4 min-w-0 flex-1 rounded-[2px] bg-foreground"
              // Opacity rather than a colour ramp: one hue, so the eye reads
              // intensity instead of hunting for a legend.
              style={{ opacity: 0.06 + cell * 0.84 }}
              title={t('analytics.units.slot', {
                day: days[d],
                hour: t('analytics.units.hourOfDay', { hour: pad(h) }),
              })}
            />
          ))}
        </div>
      ))}
    </div>
  )
}

/**
 * The same grid, drawn from a **sparse** answer (CON-239).
 *
 * There are two heatmaps for one reason, and it is not the data shape: the
 * server sends only the slots that have posts in them, so this grid holds a
 * third state {@link Heatmap} has no way to express — *never published then*.
 * Collapsing it into a zero draws "we post at 3am and nobody reads it" exactly
 * like "we have never posted at 3am", which are opposite findings and lead to
 * opposite actions.
 *
 * So an unpublished slot is a different material rather than a lighter shade of
 * the same one: flat `bg-secondary`, off the scale entirely, while a measured
 * slot starts above it and darkens with the score. The tooltip carries the
 * count and the median, which is the only place the sample behind a square is
 * available at all.
 */
export function SlotHeatmap({
  grid,
  days,
  label,
  className,
}: {
  /** Seven rows of 24; `null` is a slot with no posts. */
  grid: ({ score: number; title: string } | null)[][]
  /** Row labels, in the grid's own order. */
  days: string[]
  /** What the grid as a whole says, for anyone not reading squares. */
  label: string
  className?: string
}) {
  return (
    <div
      className={cn('flex flex-col gap-1', className)}
      role="img"
      aria-label={label}
    >
      <div className="flex gap-1 pl-8" aria-hidden>
        {Array.from({ length: 24 }, (_, h) => (
          <span
            key={h}
            // Every sixth hour only, and centred over its column by overflowing
            // it: a column can be narrower than the figure.
            className="flex min-w-0 flex-1 justify-center text-xs text-tertiary-foreground"
          >
            {h % 6 === 0 ? h : ''}
          </span>
        ))}
      </div>
      {grid.map((row, d) => (
        <div key={days[d] ?? d} className="flex items-center gap-1" aria-hidden>
          <span className="w-7 shrink-0 text-xs text-secondary-foreground">
            {days[d]}
          </span>
          {row.map((cell, h) =>
            cell ? (
              <div
                key={h}
                className="h-4 min-w-0 flex-1 rounded-[2px] bg-foreground"
                // The floor is deliberately clear of the empty cell's weight:
                // the weakest slot you have published in still has to look
                // like a slot you have published in.
                style={{ opacity: 0.16 + cell.score * 0.74 }}
                title={cell.title}
              />
            ) : (
              <div
                key={h}
                className="h-4 min-w-0 flex-1 rounded-[2px] bg-secondary"
              />
            ),
          )}
        </div>
      ))}
    </div>
  )
}

/**
 * One measure on one post, along the hours since it was published.
 *
 * Two shapes for one series, because the two questions are different. A
 * **cumulative** line answers *what has it earned* and ends on the figure in
 * the tile above it. It is drawn step-after — a snapshot is written when a
 * figure changes and holds until the next one, so a slope between two readings
 * would draw arrivals nobody saw. **Interval** columns answer *when did it earn
 * it*: each bucket stands on its own, and a revision hangs below the baseline.
 *
 * The x-axis is hours since publishing, not dates, and ends on "now". That is
 * the axis a post is compared with other posts on — the usual range behind the
 * line is what your posts had **at the same age** — and the date is already
 * on the card above.
 *
 * Measured, not stretched (`plot.tsx`): the end dot is round, and the figure
 * beside it sits where the line ends rather than in a corner it would collide
 * with.
 */
export function PostHistoryChart({
  points,
  mode,
  interval,
  ageHours,
  ticks,
  band,
  flatBand,
  fromZero,
  endValue,
  integer = false,
  formatValue = String,
  formatLevel,
  className,
}: {
  /**
   * Already shaped for the reading: running totals when cumulative, what
   * arrived in each bucket otherwise. Empty draws the no-history state — one
   * dot at the post's age, on `endValue`.
   */
  points: PostSeriesPoint[]
  mode: PostSeriesMode
  interval: PostInterval
  /** Where the axis ends: the post's age in hours. */
  ageHours: number
  ticks: { hour: number; label: string }[]
  /** The usual range at each age. Cumulative only. */
  band?: PostTypicalPoint[]
  /** A range that holds at every age — the rate's. Cumulative only. */
  flatBand?: { low: number; mid?: number; high: number }
  /** Whether the line leaves the floor at publication. Flows do; the rate doesn't. */
  fromZero: boolean
  /** The figure the line ends on — and the one dot drawn without history. */
  endValue?: number
  /** A count: the value axis steps in whole numbers. */
  integer?: boolean
  formatValue?: (value: number) => string
  /**
   * How a value-axis line is labelled, given the axis's step. Defaults to
   * `formatValue`, which can be too coarse for a scale (see `formatAxisValue`).
   */
  formatLevel?: (value: number, step: number) => string
  className?: string
}) {
  const { t } = useTranslation()
  const age = Math.max(1, ageHours)
  const cumulative = mode === 'cumulative'
  const last = points.length > 0 ? points[points.length - 1].value : endValue
  const bandPoints = cumulative ? (band ?? []) : []
  const flat = cumulative ? flatBand : undefined

  const drawn = [
    points.map((p) => ({ date: '', value: p.value })),
    bandPoints.map((p) => ({ date: '', value: p.high })),
    flat ? [{ date: '', value: flat.high }] : [],
    last !== undefined ? [{ date: '', value: last }] : [],
  ]
  // The value axis: three round lines, the top one the scale's ceiling, so a
  // figure can be read off the plot without a pointer (CON-595).
  const levels = axisTicks(Math.max(0, ...drawn.flat().map((p) => p.value)), {
    integer,
  })
  const scale = buildScale(drawn, PLOT_HEIGHT, {
    floor: true,
    ceiling: levels[2],
  })
  const levelLabels = levels.map((level) =>
    formatLevel ? formatLevel(level, levels[1]) : formatValue(level),
  )
  // The labels' column, wide enough for the longest of them. In `ch` of the
  // labels' own size, so it is reserved before the plot measures itself and a
  // narrow card shrinks the plot rather than pushing it off the edge.
  const gutter = Math.max(...levelLabels.map((label) => label.length))
  const fraction = (hour: number) => Math.min(1, Math.max(0, hour / age))

  // What a hover over an hour reads: the running total held at that age, or
  // the bucket the hour falls in.
  const valueAt = (hour: number): number | null => {
    if (points.length === 0) return hour === age ? (endValue ?? null) : null
    // A flow is on the floor until its first reading; the rate has no value
    // before it, because there was nothing to divide.
    if (cumulative) return totalAt(points, hour) ?? (fromZero ? 0 : null)
    const bucket = points.find((p) => {
      const { start, end } = bucketSpan(p, interval)
      return hour > start && hour <= end
    })
    return bucket ? bucket.value : null
  }

  return (
    <div
      className={cn('relative w-full text-xs', className)}
      style={{ paddingLeft: `calc(${gutter}ch + 0.5rem)` }}
    >
      {levels.map((level, i) => (
        <span
          key={level}
          className="pointer-events-none absolute left-0 text-right text-tertiary-foreground tabular-nums"
          style={{ top: scale(level) - 8, width: `${gutter}ch` }}
        >
          {levelLabels[i]}
        </span>
      ))}
      <Plot
        // One index per whole hour, so the plot's own pointer and crosshair
        // land on an hour, and `x(hour)` is the hour's place on the axis.
        count={age + 1}
        align="point"
        label={
          cumulative
            ? t('analytics.charts.runningTotalAria')
            : interval === 'hour'
              ? t('analytics.charts.earnedEachHourAria')
              : t('analytics.charts.earnedEachDayAria')
        }
        scale={scale}
        tooltip={(hour) => {
          const value = valueAt(hour)
          if (value === null) return null
          // The curve at this age, or the rate's range, which holds at every age.
          const usual = cumulative
            ? (bandAt(bandPoints, hour) ?? flat ?? null)
            : null
          return (
            <div className="flex flex-col gap-0.5">
              <span className="text-tertiary-foreground">
                {hour === 0
                  ? t('analytics.post.axisPublished')
                  : t('analytics.units.elapsed', {
                      span: formatHours(t, hour),
                    })}
              </span>
              <span className="font-medium tabular-nums">
                {formatValue(value)}
              </span>
              {usual && (
                <span className="text-tertiary-foreground tabular-nums">
                  {t('analytics.post.tooltipUsual', {
                    low: formatValue(usual.low),
                    high: formatValue(usual.high),
                  })}
                </span>
              )}
            </div>
          )
        }}
      >
        {({ width, height, x, y, active }) => {
          const at = (hour: number) => fraction(hour) * width
          return (
            <>
              {levels.map((level) => (
                <line
                  key={`level-${level}`}
                  x1={0}
                  x2={width}
                  y1={y(level)}
                  y2={y(level)}
                  strokeWidth={1}
                  className="stroke-quaternary"
                />
              ))}
              {ticks.slice(1, -1).map((tick) => (
                <line
                  key={tick.hour}
                  x1={at(tick.hour)}
                  x2={at(tick.hour)}
                  y1={0}
                  y2={height}
                  strokeWidth={1}
                  className="stroke-quaternary"
                />
              ))}

              {bandPoints.length > 1 && (
                <>
                  <path
                    d={`M${bandPoints
                      .map((p) => `${at(p.hour)},${y(p.high)}`)
                      .join(' L')} L${[...bandPoints]
                      .reverse()
                      .map((p) => `${at(p.hour)},${y(p.low)}`)
                      .join(' L')} Z`}
                    className="fill-quaternary"
                    opacity={0.55}
                  />
                  <path
                    d={`M${bandPoints
                      .map((p) => `${at(p.hour)},${y(p.mid)}`)
                      .join(' L')}`}
                    fill="none"
                    strokeWidth={1}
                    strokeDasharray="3 3"
                    className="stroke-quinary-foreground"
                  />
                </>
              )}

              {flat && (
                <>
                  <rect
                    x={0}
                    y={y(flat.high)}
                    width={width}
                    height={Math.max(1, y(flat.low) - y(flat.high))}
                    className="fill-quaternary"
                    opacity={0.55}
                  />
                  {flat.mid !== undefined && (
                    <line
                      x1={0}
                      x2={width}
                      y1={y(flat.mid)}
                      y2={y(flat.mid)}
                      strokeWidth={1}
                      strokeDasharray="3 3"
                      className="stroke-quinary-foreground"
                    />
                  )}
                </>
              )}

              {cumulative && points.length > 0 && (
                <path
                  d={stepPath(points, fromZero, age, at, y)}
                  fill="none"
                  strokeWidth={2}
                  className="stroke-foreground"
                  strokeLinejoin="round"
                />
              )}

              {!cumulative &&
                points.map((point) => {
                  const { start, end } = bucketSpan(point, interval)
                  const slot = at(end) - at(start)
                  // A gap between columns only while there is room for one: on
                  // a three-week-old post the hours are thinner than a pixel,
                  // and a gap there would be a lie about how many there are.
                  const bar =
                    slot > 3 ? Math.max(1, Math.min(slot * 0.7, 40)) : slot
                  const height = Math.max(
                    point.value !== 0 ? 0.75 : 0,
                    Math.abs(y(0) - y(point.value)),
                  )
                  const lit = active !== null && active > start && active <= end
                  return (
                    <rect
                      key={point.hour}
                      x={at(start) + (slot - bar) / 2}
                      y={point.value < 0 ? y(0) : y(0) - height}
                      width={Math.max(bar, 0.5)}
                      height={height}
                      className={
                        lit
                          ? 'fill-tertiary-foreground'
                          : 'fill-quaternary-foreground'
                      }
                    />
                  )
                })}

              {cumulative && last !== undefined && (
                <circle
                  cx={at(age)}
                  cy={y(last)}
                  r={3.5}
                  className="fill-foreground"
                />
              )}

              {cumulative && active !== null && points.length > 0 && (
                <ActiveDot x={x(active)} value={valueAt(active)} y={y} />
              )}
            </>
          )
        }}
      </Plot>

      {cumulative && last !== undefined && (
        <EndLabel value={formatValue(last)} scale={scale} last={last} />
      )}

      <TickRow
        ticks={ticks.map((tick) => ({
          index: tick.hour,
          fraction: fraction(tick.hour),
          label: tick.label,
        }))}
      />
    </div>
  )
}

/**
 * The line as a staircase: flat while a reading holds, straight up (or down,
 * for a revision) when the next one lands, and on to "now" from the last.
 *
 * A bucket's total was read during its hour, so it steps at the bucket's start.
 */
function stepPath(
  points: PostSeriesPoint[],
  fromZero: boolean,
  age: number,
  at: (hour: number) => number,
  y: (value: number) => number,
): string {
  const [first, ...rest] = points
  let d = fromZero
    ? `M0,${y(0)} H${at(first.hour - 1)} V${y(first.value)}`
    : `M${at(first.hour - 1)},${y(first.value)}`
  for (const point of rest) {
    d += ` H${at(point.hour - 1)} V${y(point.value)}`
  }
  return `${d} H${at(age)}`
}

function ActiveDot({
  x,
  value,
  y,
}: {
  x: number
  value: number | null
  y: (value: number) => number
}) {
  if (value === null) return null
  return <PlotFocus x={x} y={y(value)} />
}

/**
 * The figure the line ends on, over the end dot.
 *
 * HTML rather than SVG `<text>`, like the axis: it is type, and it should wrap
 * and render like the rest of the card's numbers. Above the dot, because the
 * line arrives at it from the left at the same height; below it only when the
 * dot is too near the top for the figure to fit.
 */
function EndLabel({
  value,
  scale,
  last,
}: {
  value: string
  scale: (value: number) => number
  last: number
}) {
  const dot = scale(last)
  const top = dot < 22 ? dot + 6 : dot - 22
  return (
    <span
      className="pointer-events-none absolute right-0 text-xs font-medium tabular-nums"
      style={{ top }}
    >
      {value}
    </span>
  )
}

/**
 * How a post's engagement accumulates after publishing. Read once, it tells
 * you a post's shelf life; read against a post's age it tells you whether the
 * numbers on screen are final or still moving.
 */
export function DecayCurve({
  points,
  milestones = [],
  height = 'sm',
  tone = 'neutral',
  className,
}: {
  points: { hour: number; share: number }[]
  /** Shares worth calling out — 50/75/95%, drawn as guides down to the axis. */
  milestones?: { share: number; hour: number }[]
  height?: 'sm' | 'md'
  /** `accent` draws the line in teal, as the assistant's cards do (CON-479). */
  tone?: 'neutral' | 'accent'
  className?: string
}) {
  const { t } = useTranslation()
  const W = 240
  const H = 64
  const maxHour = Math.max(...points.map((p) => p.hour), 1)
  const x = (hour: number) => (hour / maxHour) * W
  const y = (share: number) => H - PAD - share * (H - PAD * 2)
  const d = points
    .map(
      (p, i) =>
        `${i === 0 ? 'M' : 'L'}${x(p.hour).toFixed(2)},${y(p.share).toFixed(2)}`,
    )
    .join(' ')

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio="none"
      className={cn('w-full', height === 'md' ? 'h-28' : 'h-16', className)}
      role="img"
      aria-label={t('analytics.charts.decayAria')}
    >
      <path
        d={`${d} L${W},${H} L0,${H} Z`}
        className="fill-quaternary"
        opacity={0.5}
      />

      {milestones.map((m) => (
        <g key={m.share} className="stroke-quinary-foreground">
          <line
            x1={0}
            x2={x(m.hour)}
            y1={y(m.share)}
            y2={y(m.share)}
            strokeWidth={1}
            strokeDasharray="2 3"
            vectorEffect="non-scaling-stroke"
          />
          <line
            x1={x(m.hour)}
            x2={x(m.hour)}
            y1={y(m.share)}
            y2={H}
            strokeWidth={1}
            strokeDasharray="2 3"
            vectorEffect="non-scaling-stroke"
          />
        </g>
      ))}

      <path
        d={d}
        fill="none"
        strokeWidth={2}
        vectorEffect="non-scaling-stroke"
        className={
          tone === 'accent' ? 'stroke-accent-ink' : 'stroke-foreground'
        }
        strokeLinejoin="round"
      />
    </svg>
  )
}

/**
 * A proportional bar, for ranking things against each other.
 *
 * `neutral` when the rows have no line in a chart to match — a key colour that
 * keys nothing invites the reader to look for a legend that isn't there.
 */
export function RankBar({
  fraction,
  tone = 'neutral',
  className,
}: {
  /** 0–1, relative to the leader. */
  fraction: number
  tone?: 1 | 2 | 3 | 4 | 5 | 'neutral'
  className?: string
}) {
  return (
    <div
      className={cn('h-1.5 w-full overflow-hidden bg-quaternary', className)}
    >
      <div
        className={cn(
          'h-full',
          tone === 'neutral' ? 'bg-tertiary-foreground' : FILL_TONE[tone],
        )}
        style={{ width: `${Math.max(2, fraction * 100)}%` }}
      />
    </div>
  )
}

/**
 * A post against typical, drawn from the middle out.
 *
 * Two decisions, both because this bar is read as "how far off normal is this":
 *
 * **It diverges.** Typical sits at the centre line, ahead runs right, behind
 * runs left. A left-anchored bar would draw a post at 0.4× as a short bar and a
 * post at 1.1× as a slightly longer one, which is a picture of *size* — but the
 * question this section asks is *deviation*, and only a shared centre answers
 * it at a glance.
 *
 * **It is logarithmic.** Half as good and twice as good are the same size of
 * miss, and a linear scale draws 0.5× as a sliver next to a 2× that runs off
 * the end. `log2` clamped to ±2 puts 0.25× and 4× on the two edges, symmetric
 * about 1.
 */
export function PaceBar({
  pace,
  placement,
  className,
  title,
}: {
  /** 1 is exactly typical for this workspace at this post's age. */
  pace: number
  placement: 'ahead' | 'usual' | 'behind'
  className?: string
  /** The multiple in words, for the reader who wants the number off the bar. */
  title?: string
}) {
  const t = Math.max(-1, Math.min(1, Math.log2(Math.max(pace, 0.01)) / 2))
  const width = Math.max(1.5, Math.abs(t) * 50)
  const left = t < 0 ? 50 - width : 50

  return (
    <div
      title={title}
      className={cn('relative h-1.5 w-full bg-quaternary', className)}
    >
      <div
        className={cn(
          'absolute inset-y-0',
          placement === 'ahead'
            ? 'bg-positive'
            : placement === 'behind'
              ? 'bg-negative'
              : 'bg-tertiary-foreground',
        )}
        style={{ left: `${left}%`, width: `${width}%` }}
      />
      {/* The centre line is what makes the bar readable, so it is drawn over
          the fill rather than under it. */}
      <span
        className="absolute inset-y-[-2px] left-1/2 w-px -translate-x-1/2 bg-quaternary-foreground"
        aria-hidden
      />
    </div>
  )
}

/** The key dot that ties a row in a list to its line in a chart. */
export function ToneDot({ tone = 1 }: { tone?: 1 | 2 | 3 | 4 | 5 }) {
  return (
    <span
      className={cn('size-2 shrink-0 rounded-full', FILL_TONE[tone])}
      aria-hidden
    />
  )
}
