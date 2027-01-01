# Analytics

Conventions for the analytics dashboard, its demo data and the charts. Moved out of the root `CLAUDE.md` so it
loads only when needed — read this before changing the code it covers, and
keep it accurate when these rules change.

- **The analytics dashboard can be served simulated numbers, for the same
  browser and behind the same gate.** `?analytics=demo` (or the panel at
  `/flags`) points `/overview`, `/performers` and `/learnings` at
  `services/api/analytics.demo.ts`, because a local API answers
  `available: false` for all three — so the cards are otherwise only ever seen
  in their setup state. The reason is **not** that the figures are thin: the
  analytics tables live in a *separate* database (the backend keeps its own
  `migrations_analytics/` tree, and `20260729000001_drop_post_analytics`
  removed them from the main one), and `ANALYTICS_DSN` is unset in the local
  stack — which `config.go` documents as the graceful-disable default. So there
  is nothing to sweep, rather than nothing swept yet. Wiring one up needs no
  TimescaleDB and no second container: every Timescale block in those
  migrations is guarded by `IF EXISTS (… 'timescaledb')`, the API embeds and
  applies them at boot, and they track their state in `bun_migrations_analytics`
  precisely so the schema can share the dev Postgres with the control plane. `empty` and `unavailable` produce the other two answers the endpoints
  give. It is **not** the JSON-seed stub pattern: these endpoints exist and ship, so
  the demo is off by default even in dev, has to be asked for, is never
  consulted unless the deploy sets `DEV_TOOLS=1`, and is announced in the corner for as
  long as it is on — invented figures about a workspace's own posts are
  indistinguishable from real ones, and somebody would act on them. The same
  mode answers a single post's `GET /api/posts/:id/analytics` for any published
  post, linked or not, and its `GET /api/analytics/posts/:post_id` too
  (`demoPostStats`, built in the hook over the same post's figures) — the
  history, the usual range at every age and the half-lives — and hands that to
  the same mapper the live answer goes through, so the post's "What happened"
  card can be looked at in every reading. `?analytics=thin` is the same demo
  with the post read against too young a workspace — every comparison
  `insufficient_history`, no band, no typical half-life — so the card's
  "no usual range yet" state (CON-595) can be looked at too.

- **Charts are hand-rolled SVG, except the full-card plots.**
  `components/analytics/charts.tsx` draws sparklines, heatmaps, the decay
  curve, the publication rail and the rank bars itself — every shape is a
  polyline, a band or a grid of rectangles, and rolling them keeps the colours
  on semantic tokens. `TrendChart`, `ColumnChart` and the post's
  `PostHistoryChart` go through `plot.tsx`,
  which measures real pixels and owns the scale (`@visx/scale`), the pointer
  (`@visx/event`) and the hover card; only the line itself is `@visx/shape`.
  Two things not to undo: the plot is **measured, not stretched** — the old
  `preserveAspectRatio="none"` viewBox made the focus dot an ellipse and every
  pointer coordinate a conversion — and it measures with its **own**
  `useMeasuredWidth`, not `ParentSize`, which never observed a plot mounted
  after the first paint and left every switched measure blank. Sparklines keep
  the stretched viewBox; they have no pointer and nothing round.

- **Analytics cards and bars take the column's full width** (2026-11-23):
  no `capped`, no `max-w-content`, on the dashboards and on a post's
  analytics alike. Their dropdowns — a card's `choice`, the bars' `Picker` —
  are `TextSelect`'s `button` variant.

- **The post's chart has a value axis: three round lines.** `axisTicks`
  (`plot.tsx`) picks 0, a round middle and a round top at or above the
  tallest thing drawn, and the top is the scale's ceiling, so 1,817 reach
  reads 0 / 1,000 / 2,000 and a figure can be read off without a pointer.
  The labels sit in a gutter sized in `ch` to the longest of them. With the
  axis there, nothing under the bars restates their peak (CON-595).

- **The post's engagement rate is interactions ÷ reach, divided on the
  client.** `readMetrics` never reads the wire's `engagement_rate`: the tile,
  the sparkline and the chart are one division of the figures the tiles
  show, and with no reach there is no rate — never one per impression. The
  wire's field was once Zernio's percentage of impressions and the tile read
  123% (CON-595, CON-596).

- **A measure is drawn in one shape, decided in one place.** `drawnSeries`
  (`analytics/format.ts`) says whether a series is accumulated, and both the
  tile's sparkline and the chart under it ask it. They used to each hold a
  copy and drifted — per-day bars under a label reading "Cumulative reach",
  above a chart drawing the running total.

- **A message is measured by the server, and only what means the same is
  added up.** "Across platforms" on the post screen, the Performers card's
  **Each message** and a campaign's "Where each message worked" read
  CON-635's endpoints and never group or sum analytics rows themselves.
  Interactions — link clicks included, the server's `interactions` (CON-669) —
  and their parts are summed; who saw a post (impressions, reach, views) is set
  side by side and never added; a rate is shown against its own platform's
  usual, in words by the server's `direction` and in colour by the figure's
  sign (CON-675). The board's grouping is
  `group` in the address. See
  [`technical-decisions.md#message-analytics`](../technical-decisions.md#message-analytics)
  (CON-641).
