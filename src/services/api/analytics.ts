import { apiJson } from './http'
import {
  demoLearnings,
  demoMessagePerformers,
  demoMessagesGrid,
  demoMode,
  demoOverview,
  demoPerformers,
  demoPieceStats,
} from './analytics.demo'
import type {
  AnalyticsLearnings,
  AnalyticsOverview,
  InsightEnvelope,
  LearningsMetric,
  LearningsSection,
  MessagePerformersBoard,
  MessagesGrid,
  PerformerSort,
  PerformersBoard,
  PieceStats,
  PinterestAccountInsights,
} from '@/types/analytics'
import type { PieceSummary } from '@/types/posts'

const BASE = '/api/analytics'

/* ------------------------------------------------ the dashboard endpoints -- */

/**
 * Whether this browser has asked to be served simulated numbers instead.
 *
 * Unlike the `STUBBED` constant in `tiers.stub.ts`, these three endpoints exist
 * and answer — the demo is for a dev machine whose analytics database has never
 * seen a refresh sweep, so every card is stuck in its setup state. It is off by
 * default, has to be asked for with `?analytics=demo`, and is never consulted
 * in production, where dev tools are off. See `analytics.demo.ts`.
 */
function demo(): boolean {
  return demoMode() !== 'live'
}

/**
 * The window every dashboard read is asked for, in the server's own vocabulary.
 *
 * `from`/`to` win over `window` and must be sent together — one alone is a 400.
 * Neither is defaulted here: the server's own default (28 days, ending today,
 * UTC) is the one thing a client must not reimplement, because "today" is a
 * question about the server's clock.
 */
export type AnalyticsWindowQuery = {
  /** `28d`, `12w`, `6mo`. Beyond 400 days the server answers `window_too_large`. */
  window?: string
  /** Inclusive `YYYY-MM-DD`. Only meaningful with `to`. */
  from?: string
  /** Inclusive `YYYY-MM-DD`. Only meaningful with `from`. */
  to?: string
}

function windowParams(query: AnalyticsWindowQuery): URLSearchParams {
  const params = new URLSearchParams()
  if (query.window) params.set('window', query.window)
  if (query.from) params.set('from', query.from)
  if (query.to) params.set('to', query.to)
  return params
}

/**
 * The platforms a dashboard read is narrowed to (CON-289), as Zernio slugs.
 *
 * Repeated rather than joined — `?platform=linkedin&platform=instagram` — and
 * the union of them. Empty or absent sends nothing, which is *every* platform:
 * never spell "all" out as the full list, or a platform connected later is left
 * out of a view that claims to be the whole workspace. A slug the server does
 * not know is a 400 `invalid_platform` for the whole request, not a widening.
 */
export type AnalyticsPlatformQuery = {
  platforms?: readonly string[]
}

function appendPlatforms(
  params: URLSearchParams,
  query: AnalyticsPlatformQuery,
): URLSearchParams {
  for (const slug of query.platforms ?? []) params.append('platform', slug)
  return params
}

/**
 * The campaign a windowed read is narrowed to (CON-288): its posts and their
 * figures only. Absent is the whole workspace. `/learnings` takes none — its
 * lessons are workspace-wide.
 */
export type AnalyticsCampaignQuery = {
  campaignId?: string
}

function appendCampaign(
  params: URLSearchParams,
  query: AnalyticsCampaignQuery,
): URLSearchParams {
  if (query.campaignId) params.set('campaign_id', query.campaignId)
  return params
}

function search(params: URLSearchParams): string {
  const qs = params.toString()
  return qs ? `?${qs}` : ''
}

/**
 * Whether an answer means "there is nothing to show" rather than "here it is".
 *
 * The dashboard endpoints never fail for a workspace that isn't set up or
 * hasn't published: they answer 200 with `available: false` and a reason, which
 * is a state to explain and not an error to retry. A single post's own read
 * still says it with a 503 — see `isPostAnalyticsUnavailable`.
 */
export function envelopeUnavailable(
  envelope: InsightEnvelope<unknown>,
): boolean {
  return !envelope.available || envelope.data === null
}

/**
 * Whether a learnings section has enough history to be read.
 *
 * Each of the three withdraws on its own, so this is asked per section rather
 * than once for the response — a workspace can know when to post and not yet
 * know how long a post lives.
 */
export function hasHistory<T>(section: LearningsSection<T>): section is T {
  return !(
    typeof section === 'object' &&
    section !== null &&
    'insufficient_history' in section &&
    (section as { insufficient_history?: boolean }).insufficient_history ===
      true
  )
}

/**
 * The whole windowed dashboard in one read: five KPI cards, a series per
 * metric, and the deterministic callouts (CON-237).
 *
 * Narrowed by platform like the other two (CON-289). `granularity` is deliberately not exposed: the server
 * buckets weekly past 90 days on its own, and forcing `week` on a short window
 * produces four points where the reader expects twenty-eight.
 */
export type OverviewQuery = AnalyticsWindowQuery &
  AnalyticsPlatformQuery &
  AnalyticsCampaignQuery

/**
 * One Pinterest account's totals for `[from, to]` (CON-590): a live read of
 * Zernio, cached by the server. Pinterest keeps 89 days, so an older `from` is
 * moved up. `available: false` with `addon_required` when the workspace has no
 * Analytics add-on — a state, not a failure.
 */
export async function fetchPinterestInsights(query: {
  accountId: string
  from?: string
  to?: string
}): Promise<InsightEnvelope<PinterestAccountInsights>> {
  const params = new URLSearchParams({ account_id: query.accountId })
  if (query.from) params.set('from', query.from)
  if (query.to) params.set('to', query.to)
  return apiJson<InsightEnvelope<PinterestAccountInsights>>(
    `${BASE}/pinterest/account-insights?${params.toString()}`,
    'Unable to fetch the Pinterest numbers',
  )
}

export async function fetchAnalyticsOverview(
  query: OverviewQuery = {},
): Promise<InsightEnvelope<AnalyticsOverview>> {
  if (demo()) return demoOverview(query)
  return apiJson<InsightEnvelope<AnalyticsOverview>>(
    `${BASE}/overview${search(appendCampaign(appendPlatforms(windowParams(query), query), query))}`,
    'Unable to fetch analytics',
  )
}

export type PerformersQuery = AnalyticsWindowQuery &
  AnalyticsPlatformQuery &
  AnalyticsCampaignQuery & {
    /** Default `against_typical`. Anything outside the union is a 400. */
    by?: PerformerSort
    /** Rows *per list*, not in total. Clamped to 20. */
    limit?: number
  }

/**
 * The window's best and worst posts, each scored against the typical post on
 * its platform at the same age (CON-238).
 *
 * Ranking is the server's: `best`/`worst` come back already ordered under `by`,
 * and the middle of the distribution is never sent, so switching criterion is a
 * refetch rather than a re-sort.
 */
export async function fetchPerformers(
  query: PerformersQuery = {},
): Promise<InsightEnvelope<PerformersBoard>> {
  if (demo()) return demoPerformers(query)
  const params = windowParams(query)
  if (query.by) params.set('by', query.by)
  if (query.limit !== undefined) params.set('limit', String(query.limit))
  appendPlatforms(params, query)
  appendCampaign(params, query)
  return apiJson<InsightEnvelope<PerformersBoard>>(
    `${BASE}/performers${search(params)}`,
    'Unable to fetch analytics',
  )
}

/* ------------------------------------------------- a message (CON-635) -- */

/**
 * A message's published posts measured together (`GET /api/analytics/pieces
 * /:id`): each side by side, and the counts that mean the same everywhere added
 * up. Addressed by the set's id — the open post's `piece.id`; a set gone since
 * is a 404 `piece_not_found`. The summary travels whole so the demo can answer
 * for the posts the screen actually holds.
 */
export async function fetchPieceStats(
  piece: PieceSummary,
): Promise<InsightEnvelope<PieceStats>> {
  if (demo()) return demoPieceStats(piece)
  return apiJson<InsightEnvelope<PieceStats>>(
    `${BASE}/pieces/${encodeURIComponent(piece.id)}`,
    'Unable to fetch analytics',
  )
}

export type MessagePerformersQuery = AnalyticsWindowQuery &
  AnalyticsPlatformQuery &
  AnalyticsCampaignQuery & {
    /** Rows *per list*, not in total. Clamped to 20. */
    limit?: number
  }

/**
 * The performers board by message (`group=message`): an original and its
 * adaptations as one row, ranked on their interactions added up — `by` means
 * nothing here, so none is sent. A platform filter keeps a message that has a
 * post there and counts only those posts.
 */
export async function fetchMessagePerformers(
  query: MessagePerformersQuery = {},
): Promise<InsightEnvelope<MessagePerformersBoard>> {
  if (demo()) return demoMessagePerformers(query)
  const params = windowParams(query)
  params.set('group', 'message')
  if (query.limit !== undefined) params.set('limit', String(query.limit))
  appendPlatforms(params, query)
  appendCampaign(params, query)
  return apiJson<InsightEnvelope<MessagePerformersBoard>>(
    `${BASE}/performers${search(params)}`,
    'Unable to fetch analytics',
  )
}

export type MessagesGridQuery = AnalyticsWindowQuery & { campaignId: string }

/**
 * A campaign's messages against its platforms (`GET /api/analytics/messages`):
 * each post's engagement rate against its platform's usual. The campaign is
 * required; the platform filter doesn't apply — the columns are the
 * platforms.
 */
export async function fetchMessagesGrid(
  query: MessagesGridQuery,
): Promise<InsightEnvelope<MessagesGrid>> {
  if (demo()) return demoMessagesGrid(query)
  const params = windowParams(query)
  params.set('campaign_id', query.campaignId)
  return apiJson<InsightEnvelope<MessagesGrid>>(
    `${BASE}/messages${search(params)}`,
    'Unable to fetch analytics',
  )
}

export type LearningsQuery = AnalyticsPlatformQuery & {
  /** Lower bound, `YYYY-MM-DD`. Omitted means all-time. */
  since?: string
  /** `90d`, `12w`, `6mo` — the comparison window for what's fading. */
  trendWindow?: string
  metric?: LearningsMetric
}

/**
 * What the workspace has learned, over all of its history (CON-239).
 *
 * Deliberately *not* windowed with the rest of the dashboard: "your posts land
 * on Tuesday evenings" is not a fact about the last 28 days, and putting it
 * under the same date control would imply it is. `since` exists to cut off a
 * past the workspace has disowned, not to make this a period view.
 *
 * The platform filter *does* reach it, and the server narrows before its
 * minimum-support floors run — so a single platform's thin history comes back
 * as `insufficient_history` per section rather than as a lesson from a handful
 * of posts.
 */
export async function fetchLearnings(
  query: LearningsQuery = {},
): Promise<InsightEnvelope<AnalyticsLearnings>> {
  if (demo()) return demoLearnings(query)
  const params = new URLSearchParams()
  if (query.since) params.set('since', query.since)
  if (query.trendWindow) params.set('trend_window', query.trendWindow)
  if (query.metric) params.set('metric', query.metric)
  appendPlatforms(params, query)
  return apiJson<InsightEnvelope<AnalyticsLearnings>>(
    `${BASE}/learnings${search(params)}`,
    'Unable to fetch analytics',
  )
}
