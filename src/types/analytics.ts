/**
 * The analytics surface the API exposes under `/api/analytics` (CON-93 §7,
 * extended by CON-125, CON-153 and the CON-236–239 dashboard). Mirrors the Go
 * shapes in `models/post_analytics.go`, `repository/post_analytics.go` and the
 * `analytics/{overview,performers,learnings}` packages.
 *
 * The endpoints this client reads behind that prefix answer in two ways when
 * something is missing (the stored post list, `/posts`, is not read here):
 *
 * - **Live insights** (`/best-times`, `/content-decay`, `/posting-frequency`,
 *   `/followers`) proxy or read per request and always answer 200, wrapping the
 *   payload in {@link InsightEnvelope} with `available: false` when the tenant
 *   has no profile or lacks the Analytics add-on.
 * - **The dashboard** (`/overview`, `/performers`, `/learnings`) uses that same
 *   envelope, and adds `no_data` to its reasons — the workspace is configured
 *   and simply hasn't published anything the window can describe.
 *
 * CON-236 reworked the storage under all of this without changing a field:
 * `last_refreshed_at` is now the internal `last_checked_at`, so freshness
 * survives the change-detection dedup that keeps the trend table honest.
 *
 * The overview and the board narrow to one campaign (`campaign_id`, CON-288);
 * the lessons refuse one. One post's own history and its comparison with a
 * typical post are `/posts/:post_id` ({@link PostStats}, CON-250).
 */

/** The engagement block, identical on a post row and inside a platform row. */
export type AnalyticsMetrics = {
  impressions: number
  reach: number
  likes: number
  comments: number
  shares: number
  saves: number
  clicks: number
  views: number
  /**
   * Interactions (likes + comments + shares) ÷ reach, a fraction: 0.031 is
   * 3.1%, and 0 when reach is 0. The server computes it from the counts
   * (CON-596); it used to pass Zernio's percentage of impressions through.
   */
  engagement_rate: number
}

/**
 * How the insight and dashboard endpoints answer. They never fail for a tenant that
 * simply isn't set up: `available: false` with a `reason` is the normal answer,
 * so a caller renders an explanation rather than an error.
 *
 * The reasons in circulation are `not_configured` (no Zernio profile, or this
 * deployment has no analytics database), `addon_required` (the tenant's Zernio
 * plan lacks the Analytics add-on) and — new with CON-237/238/239 —
 * **`no_data`**, which is not a fault at all: the workspace is wired up and has
 * published nothing the window can describe. `reason` stays a plain string
 * because the server is free to add one, and a caller that has to narrow it
 * must handle the value it has never heard of by explaining rather than
 * crashing. Read it through `envelopeUnavailable` (`services/api/analytics`).
 */
export type InsightEnvelope<T> = {
  available: boolean
  reason?: string
  data: T | null
}

/**
 * A Pinterest account's own numbers (CON-590) — Zernio's answer, passed
 * through: a total per metric over the range, and the metrics it couldn't
 * serve named rather than sent as zero. Needs Zernio's Analytics add-on; the
 * envelope says `addon_required` without it.
 */
export type PinterestAccountInsights = {
  accountId: string
  dateRange: { since: string; until: string }
  metrics: Partial<
    Record<
      PinterestInsightMetric,
      { total: number; values?: { date: string; value: number }[] }
    >
  >
  unavailableMetrics?: string[]
}

export type PinterestInsightMetric =
  | 'impressions'
  | 'engagements'
  | 'saves'
  | 'pin_clicks'
  | 'outbound_clicks'
  | 'follower_count'
  | 'followers_gained'
  | 'followers_lost'

/* -------------------------------------------------- one post's own numbers -- */

/**
 * `GET /api/posts/:id/analytics` — the only endpoint that answers about a
 * single post, and the only one that carries the full nine-measure block.
 *
 * It is **not** under `/api/analytics`: it hangs off the post
 * (`handlers/posts.go`), and says it has no analytics database with a 503 of
 * its own — see `services/api/postAnalytics`.
 *
 * Five answers, and a caller has to tell all five apart:
 *
 * - **200** with a snapshot — {@link PostAnalyticsSnapshot}.
 * - **200 `{status: "pending", post_id}`** — published through the publisher,
 *   and the refresh sweep has not reached it yet. Built for polling (CON-93
 *   §10), so it is a state to wait in, never an error.
 * - **404** — no such post.
 * - **409 `{code: "not_published_via_publisher"}`** — the post exists and was
 *   never published through a publisher, so analytics is undefined for it
 *   rather than missing. The normal answer for a draft.
 * - **503** — this deployment has no analytics database.
 */
export type PlatformAnalyticsRow = {
  /** The wire slug (`linkedin`). */
  platform: string
  /** Zernio's own per-row state. Opaque — never branched on. */
  status?: string
  platform_post_id?: string
  /** **Zernio's** account id, not our `social_account_id`. */
  account_id?: string
  /** The handle it went out as. Omitted when empty. */
  account_username?: string
  /** Where it lives on the platform. Omitted when empty. */
  platform_post_url?: string
  /** Opaque — never branched on; `error_message` is the unambiguous signal. */
  sync_status?: string
  /**
   * Why this platform is reporting nothing. Non-empty is the one branch worth
   * taking: it means the numbers below are not a result, and the connection
   * usually needs re-authorising.
   */
  error_message?: string
  /** Zernio's own re-auth URL. We send people to our connections screen instead. */
  reauthorize_url?: string
  analytics: AnalyticsMetrics
}

/**
 * One post's current figures.
 *
 * `platform_analytics` holds **one row**: an Ogen post has one platform and one
 * account (`models/post.go`), so this is a sidecar of facts about that single
 * publication rather than a breakdown. A post fanned out to three platforms is
 * three posts.
 *
 * The top-level `analytics` block is Zernio's own headline, copied verbatim
 * beside the row rather than summed from it — so headline and row agreeing is
 * an assumption, not an invariant.
 */
export type PostAnalyticsSnapshot = {
  post_id: string
  publisher: string
  publisher_post_id: string
  sync_status: string
  /** The publisher's "numbers computed at". `null` until it reports one. */
  metrics_last_updated: string | null
  /** When Ogen last *looked* — bumped every check, so it survives dedup. */
  last_refreshed_at: string
  analytics: AnalyticsMetrics
  platform_analytics: PlatformAnalyticsRow[]
}

/** The other 200: measured nothing yet, come back later. */
export type PostAnalyticsPending = {
  status: 'pending'
  post_id: string
}

export type PostAnalyticsAnswer = PostAnalyticsSnapshot | PostAnalyticsPending

/**
 * `GET /api/analytics/posts/:post_id` — one post's statistics (CON-250,
 * `analytics/poststat`), inside the usual {@link InsightEnvelope}.
 *
 * What the post screen reads from it is the two things CON-93 cannot say: how
 * the figures arrived (`series`) and what a typical post of the workspace had
 * at the same age (`overview.cards[].typical`). The figures themselves, the
 * publication's health and the `pending` poll stay on CON-93.
 *
 * 404 for an unknown post or another tenant's, 409 for one not published
 * through a publisher — the same gate as CON-93, so neither is asked for.
 */
export type PostStats = {
  updated_at: string
  /** The post is younger than the workspace's settling time. */
  still_counting: boolean
  post: { post_id: string; published_at: string; age_hours: number }
  overview: {
    state: 'ready' | 'awaiting_platform'
    /** Server-authored English ("first 70 hours"). Not a catalogue key. */
    window_label: string
    cards: PostStatsCard[]
    /** Server-authored English findings. Empty while awaiting the platform. */
    narrative: AnalyticsInsight[]
  }
  /**
   * A running total per metric since publishing — never a per-bucket value.
   * Starts at (0, 0) unless the first snapshot is at hour 0, is at most 60
   * points, and carries a point only where a snapshot was written, which is
   * only when a figure changed.
   */
  series: Partial<Record<PostStatsMetric, PostStatsPoint[]>>
  /**
   * The usual range of the workspace's posts on this platform at each age, per
   * metric (CON-563). Day resolution: a point per age-day, at the day's end,
   * with the last one at the post's own age and equal to `cards[].typical`.
   * Flow metrics open on (0, 0, 0, 0); a metric with no usual range at the
   * post's age is left out. Always present, `{}` when empty.
   */
  typical_series: Partial<Record<PostStatsMetric, PostStatsTypicalPoint[]>>
  /** How fast this post and the workspace's posts earn (CON-563). */
  lifespan: PostStatsLifespan
}

export type PostStatsTypicalPoint = {
  age_hours: number
  p25: number
  p50: number
  p75: number
}

/** Every field nullable: a thin workspace has no lifespan curve. */
export type PostStatsLifespan = {
  /**
   * This post's own reach half-life so far: the age of the first snapshot
   * that reached half its current reach. `null` under two snapshots or with
   * no reach.
   */
  half_life_hours: number | null
  /** The workspace's: half of what a post of yours earns arrives by then. */
  typical_half_life_hours: number | null
  /** The workspace's: 95% of what a post of yours earns arrives by then. */
  typical_settled_hours: number | null
  /** How many finished posts the two typical figures are read off. */
  settled_posts: number | null
}

export type PostStatsMetric =
  | 'reach'
  | 'impressions'
  | 'interactions'
  | 'engagement_rate'
  | 'saves'
  | 'clicks'

export type PostStatsCard = {
  metric: PostStatsMetric
  value: number
  /** Value ÷ the typical post's at the same age. `null` on a thin baseline. */
  against_typical: number | null
  delta_pct: number | null
  band?: 'above' | 'typical' | 'below'
  /** Set, to this value only, when the baseline is too thin to compare with. */
  baseline?: 'insufficient_history'
  /**
   * The usual range of the workspace's posts on this platform **at this
   * post's age**, in the card's unit (engagement rate as a fraction).
   */
  typical?: { p25: number; p50: number; p75: number }
}

export type PostStatsPoint = {
  /** Whole hours since publishing, rounded down. */
  age_hours: number
  value: number
}

/* ------------------------------------------------ the dashboard endpoints -- */

/**
 * The wire shapes behind `/api/analytics/{overview,performers,learnings}`
 * (CON-237/238/239, landed 2026-08-27). Mirrors `analytics/overview`,
 * `analytics/performers` and `analytics/learnings` in the Go repo.
 *
 * Two things about them that catch a client out, said once here:
 *
 * - **Everything is tenant-scoped unless narrowed.** All three take a
 *   repeatable `platform` (Zernio slugs, the union; CON-289); the overview and
 *   the board also take `campaign_id` (CON-288), and the lessons refuse it.
 * - **Every window is resolved by the server and echoed back.** Never re-derive
 *   the dates from the shorthand that was sent: `28d` includes today, so its
 *   `from` is 27 days back, and a client that computes its own labels drifts by
 *   a day the first time it runs near midnight UTC.
 */

/** The server's resolved window. `granularity` is on `/overview` only. */
export type AnalyticsWindow = {
  /** Inclusive, `YYYY-MM-DD`. */
  from: string
  /** Inclusive, `YYYY-MM-DD` — the server has already subtracted the day. */
  to: string
  days: number
  granularity?: 'day' | 'week' | 'month'
}

/**
 * One deterministic callout. No model wrote this: the rules are pure predicates
 * over the window's aggregates (`analytics/insights`), which is why the text is
 * English from the server rather than a key.
 *
 * `severity` is **not** polarity — `info` and `note` say how loudly to render a
 * sentence, not whether its news is good. Nothing on the wire says that, so a
 * surface that colours insights has to decide from the id.
 */
export type AnalyticsInsight = {
  id: string
  severity: 'info' | 'note'
  text: string
  /** An optional second line. */
  note?: string
}

/** The five the overview reports. There is no series for anything else. */
export type OverviewMetric =
  'reach' | 'interactions' | 'engagement_rate' | 'followers' | 'posts_published'

export type OverviewCard = {
  metric: OverviewMetric
  /** Server-authored English ("Cumulative reach"). Not a catalogue key. */
  label: string
  value: number
  /** Already a percentage, to one decimal — `12.4` is +12.4%, not 0.124. */
  delta_pct: number
  /** From `delta_pct` with a ±0.5% dead band, so `flat` is a real answer. */
  direction: 'up' | 'down' | 'flat'
  /**
   * `insufficient_history` until a tenant has accrued enough prior windows —
   * which is every tenant today, so the usual-range band is never drawn yet.
   */
  baseline: string
  /** The same array as `series[metric].current`. */
  sparkline: number[]
}

/** One bucket's usual range. Absent from every response until baselines exist. */
export type OverviewBand = {
  lower: number
  upper: number
}

export type OverviewSeries = {
  /** ISO date of each bucket's start. */
  buckets: string[]
  current: number[]
  /**
   * The previous window, **index-aligned to `buckets`** rather than carrying
   * its own dates: it is drawn as a ghost behind the current line, so day 3 of
   * then sits under day 3 of now. Labelling these points with `buckets[i]` is
   * therefore wrong by exactly one window.
   */
  previous: number[]
  band?: OverviewBand[]
}

export type AnalyticsOverview = {
  window: AnalyticsWindow
  /**
   * The newest `last_checked_at` across the rows behind this answer — when Ogen
   * last *looked*, not when the numbers last moved. The Go zero time
   * (`0001-01-01T00:00:00Z`) means nothing has ever been checked.
   */
  updated_at: string
  cards: OverviewCard[]
  series: Record<OverviewMetric, OverviewSeries>
  insights: AnalyticsInsight[]
}

/** What `/performers` will rank by. Anything else is a 400 `invalid_sort`. */
export type PerformerSort =
  'against_typical' | 'reach' | 'engagement_rate' | 'interactions'

/**
 * The account a row went out on. Every field is omitted when empty.
 * `display_name` and `avatar_url` are labelled from `social_accounts`, whose
 * picture was empty until CON-550 and can still be absent or expired, so a
 * row's picture has to fall back.
 *
 * The **platform is not here**: it is `PerformerRow.platform`, one level up.
 */
export type PerformerAccount = {
  id?: string
  username?: string
  display_name?: string
  avatar_url?: string
}

export type PerformerMetrics = {
  impressions: number
  likes: number
  comments: number
  shares: number
  engagement_rate: number
}

export type PerformerRow = {
  post_id: string
  publisher_post_id: string
  title: string
  /** The wire slug (`linkedin`), not our platform id. */
  platform: string
  account: PerformerAccount
  /** Reach is the headline and sits outside `metrics`, which holds the rest. */
  reach: number
  /** The post is younger than three days, so its total is still moving. */
  reach_still_accruing: boolean
  /** Share of the window's reach, 0–1. */
  period_share: number
  metrics: PerformerMetrics
  /**
   * Against the typical post on this platform *at the same age* — 1 is typical,
   * 2 is twice. `null` when the platform has fewer than three measured posts to
   * build a curve from; those rows carry `baseline: "insufficient_history"` and
   * were ranked on the raw metric instead.
   */
  against_typical: number | null
  /** Present only alongside a multiplier. */
  direction?: 'above' | 'typical' | 'below'
  /** Present only *instead of* one. */
  baseline?: string
  /** RFC3339. */
  published_at: string
  age_days: number
}

/**
 * Best and worst for the window.
 *
 * `best` and `worst` are capped at `limit` (default 5, clamped to 20) and do not
 * overlap; `total_posts` is how many the window actually held. There is no way
 * to ask for the middle, so re-ranking by another criterion is a refetch with a
 * different `by`, never a client-side sort.
 *
 * The three lists can arrive as `null` rather than `[]` — a Go nil slice. A
 * window with four posts fills `best` and sends `worst: null`, since the two
 * ends do not overlap. Read them through `?? []`.
 */
export type PerformersBoard = {
  window: AnalyticsWindow
  updated_at: string
  by: PerformerSort
  total_posts: number
  best: PerformerRow[] | null
  worst: PerformerRow[] | null
  insights: AnalyticsInsight[] | null
}

/* ----------------------------------------------- a message (CON-635) -- */

/**
 * Whether a post's figures are in (CON-635): `ready` is measured; the
 * platform has not reported yet; or it shares no numbers for this post.
 * Every figure on a row is `null` unless `ready` — never read a waiting post
 * as zeros.
 */
export type MetricsState = 'ready' | 'awaiting_platform' | 'not_tracked'

/** Where `against_typical` puts a post, by the server's thresholds. */
export type AgainstDirection = 'above' | 'typical' | 'below'

/** Why there is no `against_typical`, when there is a reason. */
export type AgainstBaseline = 'insufficient_history' | 'no_reach'

/** Who saw a post, in the metric its platform counts that by. Never summed. */
export type SeenBy = {
  metric: 'impressions' | 'reach' | 'views'
  value: number
}

/** One published post of a message, measured (`GET /api/analytics/pieces/:id`). */
export type PieceStatsPost = {
  post_id: string
  /** Our platform id (resolve through the catalog), not a slug. */
  platform_id: string
  /** `""` when the post has none. */
  social_account_id: string
  is_original: boolean
  published_at: string
  seen_by: SeenBy | null
  reactions: number | null
  comments: number | null
  shares: number | null
  link_clicks: number | null
  /** Likes + comments + shares. */
  engagements: number | null
  /**
   * A message's interactions (CON-669): reactions + comments + shares + link
   * clicks — what the card shows and adds up. Null while not `ready`.
   */
  interactions: number | null
  /** A fraction of the reach the platform reports (CON-596); null without it. */
  engagement_rate: number | null
  /** The rate against the platform's usual at the same age: 1 is usual. */
  against_typical: number | null
  direction: AgainstDirection | null
  /** Set only instead of a multiple, when there is a reason. */
  baseline: AgainstBaseline | null
  metrics_state: MetricsState
}

/**
 * A message measured across its platforms: its published posts in member
 * order, the counts that mean the same everywhere added up — never reach,
 * impressions or views — and the post that did best against its usual.
 */
export type PieceStats = {
  piece_id: string | null
  posts: PieceStatsPost[] | null
  totals: {
    reactions: number
    comments: number
    shares: number
    link_clicks: number
    engagements: number
    /** The rows' `interactions` added up (CON-669). */
    interactions: number
  }
  best_post_id: string | null
  /** RFC3339; the zero time when nothing has figures yet. */
  updated_at: string
}

/**
 * One message on the performers board (`group=message`): its posts added up
 * into one row, dated by the original. `post_id` is the original's — or the
 * post's own, for a message of one.
 */
export type MessagePerformerRow = {
  piece_id: string | null
  post_id: string
  campaign_id: string
  title: string
  /** Our platform ids, each once, of the members counted — narrowed by a platform filter. */
  platforms: string[] | null
  engagements: number
  /**
   * Its posts' reactions + comments + shares + link clicks added up — what
   * the board shows and ranks on (CON-669).
   */
  interactions: number
  published_at: string
  best_platform_id: string | null
  /**
   * On a message counted from one post only (CON-658): that post's account —
   * from the post's own social account where the analytics row names none
   * (CON-669) — and reach. Omitted on a message of more.
   */
  account?: PerformerAccount
  reach?: number
  reach_still_accruing?: boolean
}

export type MessagePerformersBoard = {
  window: AnalyticsWindow
  updated_at: string
  by: 'interactions'
  group: 'message'
  total_posts: number
  total_messages: number
  best: MessagePerformerRow[] | null
  worst: MessagePerformerRow[] | null
}

/** One message on one platform in the campaign's grid. */
export type MessagesGridCell = {
  post_id: string
  against_typical: number | null
  direction: AgainstDirection | null
  baseline: AgainstBaseline | null
  engagement_rate: number | null
  metrics_state: MetricsState
}

export type MessagesGridRow = {
  piece_id: string | null
  /** The original's, or the post's own for a message of one. */
  post_id: string
  title: string
  published_at: string
  /** Every column of `platforms`; `null` where the message wasn't adapted. */
  cells: Record<string, MessagesGridCell | null>
}

/** `GET /api/analytics/messages`: a campaign's messages × its platforms. */
export type MessagesGrid = {
  window: AnalyticsWindow
  updated_at: string
  /** Our platform ids: the ones a listed message has a post on, in order. */
  platforms: string[] | null
  rows: MessagesGridRow[] | null
}

/** What `/learnings` mines. Anything else is a 400 `invalid_param`. */
export type LearningsMetric = 'reach' | 'saves'

/**
 * A section that can withdraw on its own.
 *
 * Each of the three degrades independently — a workspace can have a heatmap and
 * no lifespan curve — and it says so by sending `{ "insufficient_history": true }`
 * with every other field omitted, which is why the section is a union rather
 * than a bag of optionals. Narrow it with `hasHistory` before reading anything.
 */
export type LearningsSection<T> = { insufficient_history: true } | T

export type HeatmapCell = {
  /** **0 = Sunday**, matching `/best-times` — not Monday-first. */
  day_of_week: number
  /** UTC. */
  hour: number
  /** 0–1, relative to the strongest slot. */
  score: number
  post_count: number
  median: number
}

export type HeatmapSlot = {
  day_of_week: number
  hour: number
  post_count: number
}

/**
 * The cells are **sparse** — one per slot that has a post, not 168 — so a grid
 * has to be built by the caller and the empty slots are absent rather than zero.
 */
export type LearningsHeatmap = {
  metric: string
  cells: HeatmapCell[]
  /** Absent when no slot stands out. */
  strongest?: HeatmapSlot
  measured_posts: number
}

export type LifespanPoint = {
  age_hours: number
  /** 0–1 of everything the post finally earned. */
  share_of_final: number
}

export type LearningsLifespan = {
  settled_posts: number
  t50_hours: number
  t75_hours: number
  t95_hours: number
  /** How far the curve was computed — the last `age_hours` on it. */
  horizon_hours: number
  curve: LifespanPoint[]
}

/**
 * One structural finding. Structural is the point: the mining is over media
 * format, length, hashtags, links, weekday and platform — never over what a
 * post said — so `dimension`/`segment` are a closed vocabulary the server owns
 * and `headline` is its English for the pair.
 */
export type LearningsPattern = {
  id: string
  /** `media_format`, `content_length`, `hashtag_count`, `has_link`, `posting_time`, `platform`. */
  dimension: string
  segment: string
  headline: string
  metric: string
  /** Against the rest of the workspace, e.g. 1.4 = 40% better. `works` only. */
  lift?: number
  /** Movement across the trend window. `fading` only. */
  trend?: number
  /** Posts behind it. */
  support: number
  detail: string
}

export type LearningsPatterns = {
  works?: LearningsPattern[]
  fading?: LearningsPattern[]
}

export type LearningsScope = {
  /** `YYYY-MM-DD`, or `null` for all-time. */
  since: string | null
  trend_window_days: number
  measured_posts: number
  settled_posts: number
  metric: LearningsMetric
}

export type AnalyticsLearnings = {
  scope: LearningsScope
  updated_at: string
  heatmap: LearningsSection<LearningsHeatmap>
  lifespan: LearningsSection<LearningsLifespan>
  patterns: LearningsSection<LearningsPatterns>
}
