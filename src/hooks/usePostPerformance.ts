import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import {
  fetchPostAnalytics,
  fetchPostStats,
  isNotPublishedViaPublisher,
  isPending,
  isPostAnalyticsUnavailable,
} from '@/services/api/postAnalytics'
import { ApiError } from '@/services/api/errors'
import { demoMode, demoPostStats } from '@/services/api/analytics.demo'
import {
  buildPostPerformanceView,
  type PostFacts,
} from '@/lib/postAnalyticsView'
import { canHaveAnalytics } from '@/lib/postStatusMachine'
import type { PostPerformanceView } from '@/components/analytics/types'
import type { PostStatus } from '@/types/posts'

export const POST_PERFORMANCE_KEY = ['analytics', 'post'] as const

export function postPerformanceKey(postId: string) {
  return [...POST_PERFORMANCE_KEY, postId] as const
}

/** Under the figures' key, so whatever refreshes one refreshes both. */
function postStatsKey(postId: string) {
  return [...postPerformanceKey(postId), 'stats'] as const
}

/**
 * How often to ask again while the server says `pending`.
 *
 * The sweep that fills a snapshot is periodic and server-side, so there is no
 * event to wait on — the endpoint returns `pending` at 200 specifically so a
 * client can poll (CON-93 §10). A minute is slow enough to be nearly free
 * against one indexed row and fast enough that somebody watching sees it
 * arrive.
 *
 * Not capped, on purpose: TanStack pauses an interval while the tab is in the
 * background, so a screen left open overnight stops asking on its own, and a
 * screen someone is actually looking at is one where the waiting is the point.
 */
const POLL_MS = 60_000

/**
 * What this post's numbers are doing — every answer the endpoint can give,
 * separated so the surface never has to read an error message to know which.
 *
 * `unlinked` and `waiting` are the two that look like failures and are not.
 * A post published by hand and never linked back is not missing its analytics;
 * analytics is *undefined* for it until somebody gives Ogen the URL. And a post
 * published four minutes ago has nothing wrong with it either — it is ahead of
 * the sweep.
 */
export type PostPerformanceResult =
  /** Nothing has gone out, so nothing was asked. See {@link canHaveAnalytics}. */
  | { state: 'unpublished' }
  | { state: 'loading' }
  /** Published through a publisher; the refresh sweep has not reached it yet. */
  | { state: 'waiting' }
  | { state: 'measured'; view: PostPerformanceView }
  /** Published outside Ogen and never linked back — 409. Actionable. */
  | { state: 'unlinked' }
  /** This deployment has no analytics database — 503. A configuration. */
  | { state: 'unavailable' }
  | { state: 'error' }

/**
 * One post's own figures, ready to render.
 *
 * The hook owns the gate as well as the fetch: a post that cannot have numbers
 * never reaches the network, because the only answer waiting there is a 409 and
 * a 409 on every draft anyone opens is a burnt request and a red line in the
 * console.
 *
 * `facts` come off the post document rather than the snapshot — the screen
 * already has the post it is about, and the wire carries no title, format or
 * campaign. Pass a stable object; it is a dependency of the built view.
 */
export function usePostPerformance(
  postId: string,
  status: PostStatus,
  /**
   * The publisher's own id for this post. Absent means nothing links it to the
   * thing that was actually posted — see below.
   */
  publisherPostId: string | undefined,
  facts: PostFacts,
): PostPerformanceResult {
  const { t } = useTranslation()
  const published = canHaveAnalytics(status)

  // A published post with no publisher id is the 409, and we can read it off
  // the document instead of spending a request to be told. `verify-external`
  // is what mints that id; a post that took the plain-PUT fallback instead —
  // the route out for accounts Zernio cannot verify, LinkedIn personal ones —
  // is published, unlinked, and permanently invisible to analytics until
  // somebody supplies the URL.
  //
  // The server stays the authority: the 409 is still handled below, because
  // the field could be stale in a cache this screen did not refetch.
  //
  // The analytics demo (`?analytics=demo`, dev only) answers for any published
  // post, so a local one — which never went out through a publisher — shows
  // the measured surface rather than the unlinked notice.
  const demo = demoMode()
  const linked = Boolean(publisherPostId) || demo !== 'live'
  const enabled = published && linked

  const query = useQuery({
    queryKey: postPerformanceKey(postId),
    queryFn: () => fetchPostAnalytics(postId),
    enabled,
    // Written by a periodic job, never by anything the user does here.
    staleTime: 5 * 60_000,
    refetchInterval: (q) =>
      q.state.data && isPending(q.state.data) ? POLL_MS : false,
    // None of the documented failures gets better by being asked twice: 409 is
    // a fact about the post, 503 is a fact about the deployment, and 404 means
    // the post is gone. Retrying them only holds the surface in its loading
    // state through two backoffs before showing the answer it already had.
    //
    // So the rule is by class rather than by listing statuses: an answer from
    // the server is a decision, and only a request that never got one is worth
    // repeating.
    retry: (count, error) =>
      !(error instanceof ApiError) &&
      !isPostAnalyticsUnavailable(error) &&
      count < 2,
  })

  const answer = query.data
  const measured = Boolean(answer && !isPending(answer))

  // How the figures arrived, and what a typical post had by the same age
  // (CON-250). Asked once the figures are in rather than beside them: while
  // CON-93 says `pending` there is nothing to draw, and a statistics answer
  // fetched then would sit stale through the minute the figures land in.
  //
  // It never fails the surface. Without it the figures still stand, with no
  // history under them — which is the screen as it was before it existed.
  const stats = useQuery({
    queryKey: postStatsKey(postId),
    queryFn: () => fetchPostStats(postId),
    enabled: enabled && measured,
    staleTime: 5 * 60_000,
    retry: (count, error) => !(error instanceof ApiError) && count < 2,
  })
  const statsSettled = !stats.isPending
  const statsData = stats.data ?? null

  // `now` is read here rather than inside the builder so every span on the view
  // moves together, and only when the snapshot does — a fresh `new Date()` per
  // render would rebuild the whole view on every keystroke elsewhere on the
  // screen.
  //
  // `t` is enough to catch a language switch: react-i18next rebuilds it when
  // the language changes (its snapshot is cached on `lng`), so the spans and
  // relative dates below are rebuilt with it rather than being stranded in
  // whichever language they were first built in.
  const view = useMemo(() => {
    if (!answer || isPending(answer)) return null
    const now = new Date()
    // The demo answers the statistics too, over the figures it answered
    // above, and goes through the same mapper the live answer does.
    const stats =
      demo === 'demo' || demo === 'thin'
        ? demoPostStats(answer, postId, facts.publishedAt, now)
        : statsData
    return buildPostPerformanceView(t, answer, facts, now, stats)
  }, [answer, facts, t, demo, postId, statsData])

  if (!published) return { state: 'unpublished' }
  if (!linked) return { state: 'unlinked' }
  if (query.isPending) return { state: 'loading' }
  if (isNotPublishedViaPublisher(query.error)) return { state: 'unlinked' }
  if (isPostAnalyticsUnavailable(query.error)) return { state: 'unavailable' }
  if (query.isError || !answer) return { state: 'error' }
  if (isPending(answer)) return { state: 'waiting' }
  // Held until the history is in, so a card never says "no history recorded"
  // for the moment before it draws one.
  if (!statsSettled) return { state: 'loading' }
  return view ? { state: 'measured', view } : { state: 'error' }
}
