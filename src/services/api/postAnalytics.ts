import { apiJson } from './http'
import { envelopeUnavailable } from './analytics'
import { demoMode, demoPostAnalytics } from './analytics.demo'
import { ApiError } from './errors'
import type {
  InsightEnvelope,
  PostAnalyticsAnswer,
  PostAnalyticsPending,
  PostAnalyticsSnapshot,
  PostStats,
} from '@/types/analytics'

/**
 * One post's own figures — `GET /api/posts/:id/analytics` (CON-93 FR4).
 *
 * The post screen's figures, its publication's health and its `pending` poll.
 * How those figures arrived is CON-250's {@link fetchPostStats}. See
 * `docs/analytics-contract.md` §5.
 *
 * It lives here rather than in `analytics.ts` because it is not on that prefix,
 * and the difference is load-bearing: its 503 says "post analytics is not
 * available" where `/api/analytics/posts` says "analytics is not available".
 * Two messages for one condition is the server's, not ours —
 * {@link isPostAnalyticsUnavailable} matches this one.
 */

/** The message the Go handler sends with its no-analytics-database 503. */
const UNAVAILABLE_MESSAGE = 'post analytics is not available'

/**
 * Whether a failure means this deployment has no analytics database.
 *
 * Matched on the message as well as the status: a gateway answers 503 during
 * a redeploy, and that body never parses to this message.
 */
export function isPostAnalyticsUnavailable(error: unknown): boolean {
  return (
    error instanceof ApiError &&
    error.status === 503 &&
    error.message === UNAVAILABLE_MESSAGE
  )
}

/**
 * Whether the post was never published through a publisher — the normal answer
 * for a draft, and not a fault.
 *
 * The body carries `{code: "not_published_via_publisher", error: <prose>}` and
 * `errorMessage` keeps only the prose, so the code never reaches us. The status
 * is enough: 409 is the sole conflict this endpoint raises.
 */
export function isNotPublishedViaPublisher(error: unknown): boolean {
  return error instanceof ApiError && error.status === 409
}

/** Whether the sweep has simply not reached this post yet. */
export function isPending(
  answer: PostAnalyticsAnswer,
): answer is PostAnalyticsPending {
  return (answer as PostAnalyticsPending).status === 'pending'
}

/** Narrowed the other way, so a caller reads figures without a cast. */
export function isMeasured(
  answer: PostAnalyticsAnswer,
): answer is PostAnalyticsSnapshot {
  return !isPending(answer)
}

/**
 * This post's current figures, or `pending` while it waits for the sweep.
 *
 * Everything else throws: 404, the 409 above, and the 503 above — each of which
 * a caller tells apart with the predicates in this file rather than by reading
 * the message.
 */
export async function fetchPostAnalytics(
  postId: string,
): Promise<PostAnalyticsAnswer> {
  // `?analytics=` (see `analytics.demo.ts`). Off unless asked for, and folded
  // away in a production build.
  const demo = demoMode()
  if (demo === 'unavailable') throw new ApiError(503, UNAVAILABLE_MESSAGE)
  if (demo !== 'live') return demoPostAnalytics(postId)
  return apiJson<PostAnalyticsAnswer>(
    `/api/posts/${postId}/analytics`,
    'Unable to fetch analytics for this post',
  )
}

/**
 * This post's history and its comparison with a typical post —
 * `GET /api/analytics/posts/:post_id` (CON-250).
 *
 * `null` when the envelope says there is nothing to read, which on this
 * endpoint means the deployment has no analytics database. Its 404 and 409
 * throw like CON-93's, and the hook asks under the same gate so neither is
 * normally reached.
 *
 * The demo is not asked here: `demoPostStats` answers in the hook, over the
 * figures the demo handed out for the same post, so here it reads as nothing
 * to add.
 */
export async function fetchPostStats(
  postId: string,
): Promise<PostStats | null> {
  if (demoMode() !== 'live') return null
  const envelope = await apiJson<InsightEnvelope<PostStats>>(
    `/api/analytics/posts/${postId}`,
    'Unable to fetch statistics for this post',
  )
  return envelopeUnavailable(envelope) ? null : envelope.data
}
