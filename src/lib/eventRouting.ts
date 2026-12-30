import type { QueryClient, QueryFilters } from '@tanstack/react-query'
import { postKey } from '@/hooks/usePost'
import { postAssessmentKey } from '@/hooks/usePostAssessment'
import { campaignKey } from '@/hooks/useCampaigns'
import { ASSETS_KEY, ASSET_LIST_KEY, assetKey } from '@/hooks/useContent'
import { ASSET_VIEWS_KEY, IDEA_VIEWS_KEY } from '@/hooks/useSavedViews'
import { PLATFORMS_KEY } from '@/hooks/usePlatforms'
import { ENTITLEMENTS_KEY } from '@/hooks/useEntitlements'
import { BILLING_KEY } from '@/hooks/useBilling'
import {
  DISTILL_LIST_KEY,
  DISTILLS_KEY,
  distillRunKey,
} from '@/hooks/useBrandDistill'
import { ZERNIO_ACCOUNTS_KEY, ZERNIO_HEALTH_KEY } from '@/hooks/useZernio'
import { CONNECT_INVITES_KEY } from '@/hooks/useConnectInvites'
import { ASSISTANT_THREADS_KEY } from '@/hooks/useAssistantThreads'
import { localRunKey } from '@/lib/localRuns'
import { PIECE_ANALYTICS_KEY } from '@/hooks/useMessageAnalytics'
import {
  localWriteKey,
  postAttachmentsKey,
  postNotesKey,
  postVersionsKey,
  WORKSPACE_POSTS_KEY,
} from '@/lib/queryKeys'
import type { AppEvent, EventSubject } from '@/types/events'

/**
 * What a broadcast event means to the query cache.
 *
 * This is the whole point of consuming `/api/events`: almost nothing in the
 * catalogue wants a notification, it wants an `invalidateQueries`. Screens then
 * update themselves — a teammate schedules a post and your calendar moves — with
 * no new UI anywhere.
 *
 * Two rules keep it honest:
 * - **Narrow beats blanket.** A refetch nobody asked for costs a round trip and
 *   can flicker a screen the user is reading. An event names one record; the
 *   filters it produces should too.
 * - **Nothing here shows anything.** Toasts are decided in `eventStreamStore`
 *   against a short allowlist, because most of this fires while the user is
 *   already looking at the thing that changed.
 *
 * Every type below is matched **literally** against the wire, and since
 * CON-285 the whole vocabulary is dotted — one convention across this bus and
 * the notification inbox, where nine snake_case names (`assistant_completed`,
 * `post_cloned`, …) used to be the odd ones out. That rename had no
 * compatibility window and needed none, but it is the kind of change to check
 * against the server rather than assume: a type whose spelling drifts is not
 * an error here, it is a cache that quietly stops invalidating. The server's
 * persisted taxonomies (`post_logs.event_type`, the activity events) keep the
 * snake_case spellings deliberately — only the wire moved.
 */

/**
 * Post rows live under `['campaigns', <id>, 'posts']`, and an event names the
 * post without naming its campaign — so a list refresh has to match on shape.
 * Only *mounted* lists refetch, which is at most the calendar the user is on.
 */
const CAMPAIGN_POST_LISTS: QueryFilters = {
  predicate: (query) =>
    query.queryKey[0] === 'campaigns' && query.queryKey[2] === 'posts',
}

/**
 * The workspace-wide post list (`useAssetUsage`, auto-publish) holds the same
 * rows under its own root, deliberately outside `['campaigns']` — so no
 * campaign filter ever reaches it and it has to travel with the lists above
 * wherever a post changed.
 */
const WORKSPACE_POST_LIST: QueryFilters = { queryKey: WORKSPACE_POSTS_KEY }

/**
 * Every message's figures on the post screen (CON-641): a message change
 * moves its Original tag and its members, and new numbers move its sums.
 * The read carries no post ids to aim at, and only an open card refetches.
 */
const MESSAGE_FIGURES: QueryFilters = { queryKey: PIECE_ANALYTICS_KEY }

/**
 * The assistant's thread list (CON-459). A run ending — a teammate's, since
 * this tab's own is muted and refreshes it where the turn settles — moves its
 * thread to the top, or puts it in the list for the first time.
 */
const ASSISTANT_THREADS: QueryFilters = { queryKey: ASSISTANT_THREADS_KEY }

const ZERNIO_SURFACES: QueryFilters[] = [
  // Platforms first: it — not the account list — is what the composer's account
  // picker and the post's mismatch warning actually read.
  { queryKey: PLATFORMS_KEY },
  { queryKey: ZERNIO_ACCOUNTS_KEY },
  { queryKey: ZERNIO_HEALTH_KEY },
]

/**
 * Every Ideas list and count — the workspace's and each campaign's live under
 * `['ideas', …]` (`IDEA_LIST_KEY`).
 */
const IDEA_LISTS: QueryFilters = { queryKey: ['ideas'] }

/** Splits `entity:post:abc` and friends into the record they are about. */
export function parseTopic(topic: string): EventSubject {
  if (topic === 'zernio:sync') return { kind: 'zernioSync' }
  if (topic === 'entity:ideas:list') return { kind: 'ideaLists' }
  if (topic.startsWith('entity:saved_views:'))
    return {
      kind: 'savedViews',
      surface: topic.slice('entity:saved_views:'.length),
    }
  const parts = topic.split(':')
  if (parts.length === 3 && parts[0] === 'entity' && parts[2]) {
    switch (parts[1]) {
      case 'post':
        return { kind: 'post', id: parts[2] }
      case 'campaign':
        return { kind: 'campaign', id: parts[2] }
      case 'asset':
        return { kind: 'asset', id: parts[2] }
      case 'zernio_account':
        return { kind: 'zernioAccount', id: parts[2] }
      // The id is the tenant, and the stream only carries this tab's — so it
      // names nothing a key needs.
      case 'billing':
      case 'entitlements':
        return { kind: 'plan' }
      case 'brand_distill':
        return { kind: 'brandDistill', id: parts[2] }
      case 'connect_invite':
        return { kind: 'connectInvite', id: parts[2] }
    }
  }
  return { kind: 'unknown', topic }
}

/**
 * The `localRuns` key this event would duplicate, or null if it can't be a
 * duplicate of anything.
 *
 * Only terminal AI events qualify. `post.scheduled` looks similar but isn't:
 * it is a plain mutation whose initiator already invalidated, so a second
 * invalidation is merely redundant rather than harmful.
 */
export function localRunKeyFor(event: AppEvent): string | null {
  const subject = parseTopic(event.topic)
  switch (event.type) {
    case 'assistant.completed':
    case 'assistant.failed':
      if (subject.kind === 'post' || subject.kind === 'campaign') {
        return localRunKey('assistant', subject.id)
      }
      return null
    case 'assessment.completed':
    case 'assessment.failed':
      return subject.kind === 'post'
        ? localRunKey('assessment', subject.id)
        : null
    case 'content_plan.completed':
    case 'content_plan.failed':
      return subject.kind === 'campaign'
        ? localRunKey('contentPlan', subject.id)
        : null
    default:
      return null
  }
}

/**
 * `zernio.sync.ok` is the one event nobody triggered: a timer fires it for the
 * whole tenant whether or not anything moved. Refetching three queries on that
 * schedule, in every open tab, forever, is a cost with no user behind it — so
 * the summary decides.
 *
 * Shape as measured: `"upserts=1 soft_deletes=0"`. An unreadable summary counts
 * as a change; being wrong towards a refetch is the cheap direction.
 */
function syncChangedAnything(payload: Record<string, unknown> | null): boolean {
  const summary = payload?.summary
  if (typeof summary !== 'string') return true
  const counts = [...summary.matchAll(/=(\d+)/g)].map((m) => Number(m[1]))
  if (counts.length === 0) return true
  return counts.some((n) => n > 0)
}

/** Every query this event makes stale. Empty means the event changes nothing. */
export function invalidationsFor(event: AppEvent): QueryFilters[] {
  const subject = parseTopic(event.topic)

  switch (subject.kind) {
    case 'post': {
      const post = { queryKey: postKey(subject.id) }
      const versions = { queryKey: postVersionsKey(subject.id) }
      const notes = { queryKey: postNotesKey(subject.id) }
      switch (event.type) {
        // A background job wrote numbers no client could have known about.
        // The single genuinely new fact in the catalogue.
        case 'post.analytics.updated':
          return [
            post,
            CAMPAIGN_POST_LISTS,
            WORKSPACE_POST_LIST,
            MESSAGE_FIGURES,
          ]
        // The clone is a new row, so only the lists change: `subject.id` is
        // the *new* post (the source is in `payload.sourcePostId`), and a post
        // nobody has fetched yet has no cache entry to make stale.
        case 'post.cloned':
          return [CAMPAIGN_POST_LISTS, WORKSPACE_POST_LIST]
        // The post's message changed (CON-632/633): linked, detached, given a
        // new original, dissolved or shifted. Sent to every member, so the
        // post and the lists — an open peek (`pieceKey`) is under the
        // workspace's — carry the new summary.
        case 'post.piece_changed':
          return [
            post,
            CAMPAIGN_POST_LISTS,
            WORKSPACE_POST_LIST,
            MESSAGE_FIGURES,
          ]
        // A restore writes two versions (the auto-save of unsnapshotted
        // edits, then the copy) — the history is as stale as the post is.
        case 'post.restored':
          return [post, versions, CAMPAIGN_POST_LISTS, WORKSPACE_POST_LIST]
        // Split into a thread (CON-555): a new body and type, a version or two
        // behind them, and every file moved onto post 1. The tab that split it
        // holds this back while its own answer lands (`localWriteKey`).
        case 'post.thread_split':
          return [
            post,
            versions,
            { queryKey: postAttachmentsKey(subject.id) },
            CAMPAIGN_POST_LISTS,
            WORKSPACE_POST_LIST,
          ]
        case 'post.scheduled':
          return [post, CAMPAIGN_POST_LISTS, WORKSPACE_POST_LIST]
        // A file was added, changed, moved or removed — by this editor, a
        // teammate's, or an integration such as the Figma plugin attaching
        // from outside the app (CON-345). The media list, and the post lists
        // — never the post itself: the body is untouched, and refetching it
        // would land under an active autosave. The lists come along because
        // each row carries a `cover_url` taken from the first drawable file
        // (CON-247), so a calendar is as stale as the media list is.
        // The actor's own copy is deliberately not muted — the plugin's upload
        // *is* the actor's, and it is the case this event exists for.
        case 'post.attachments.changed':
          return [
            { queryKey: postAttachmentsKey(subject.id) },
            CAMPAIGN_POST_LISTS,
            WORKSPACE_POST_LIST,
          ]
        // The post flow snapshots before it rewrites. Only reaches other
        // people's tabs — the actor's own copy is suppressed as a local run,
        // and handled where the turn settles (assistantStore, from `touched`).
        // The turn may also have written notes (CON-188) — its `createNote`
        // tool persists as it runs, and a note-only turn changes neither the
        // body nor the history. Listed unconditionally because the broadcast
        // carries no record of which tools fired.
        case 'assistant.completed':
          // The list comes along because the turn may have rewritten the
          // title, and a calendar showing the old one has no other way to
          // find out — there is no `post_updated` in the catalogue. Same rule
          // as everywhere here: if the post is stale, the rows are too.
          return [
            post,
            versions,
            notes,
            CAMPAIGN_POST_LISTS,
            WORKSPACE_POST_LIST,
            ASSISTANT_THREADS,
          ]
        case 'assistant.failed':
          // Notes are written by the tool as it goes, not at the end, so a
          // failed turn can still have left some behind — and a turn that
          // failed part-way can have written the body first.
          return [
            post,
            notes,
            CAMPAIGN_POST_LISTS,
            WORKSPACE_POST_LIST,
            ASSISTANT_THREADS,
          ]
        case 'assessment.completed':
        case 'assessment.failed':
          // Its own namespace, deliberately not nested under the post — see
          // `postAssessmentKey`.
          return [{ queryKey: postAssessmentKey(subject.id) }]
        default:
          return []
      }
    }

    case 'campaign':
      switch (event.type) {
        case 'assistant.completed':
        case 'assistant.failed':
          return [
            { queryKey: campaignKey(subject.id) },
            WORKSPACE_POST_LIST,
            ASSISTANT_THREADS,
          ]
        case 'content_plan.completed':
        case 'content_plan.failed':
          // The post list and the overview both nest under this key, and a
          // content plan writes posts, so one filter covers all three. The
          // workspace-wide list holds those same posts outside the namespace.
          return [{ queryKey: campaignKey(subject.id) }, WORKSPACE_POST_LIST]
        default:
          return []
      }

    case 'asset': {
      // An analysis lens moved (CON-364): queued, running, or settled with a
      // summary and ideas. The asset's own subtree holds its analyses and its
      // `analysis_status`; the ideas it distilled are Ideas-inbox rows, so
      // every ideas list is stale too. The same event also arrives on the
      // campaign's topic for a campaign lens — this one is enough.
      // The list rows carry the analysis's status, gist and idea counts
      // (CON-374), so the lists are stale with it.
      // A request for more ideas moved (CON-397): the same three places,
      // since a run that lands adds ideas to the lens, to the list's counts
      // and to the Ideas inbox. The runs themselves sit under the asset's key
      // (`useIdeaDistill`). Also sent on the campaign's topic; this is enough.
      if (
        event.type === 'asset.analysis.updated' ||
        event.type === 'asset.ideas.distill.updated'
      ) {
        return [
          { queryKey: assetKey(subject.id) },
          { queryKey: ASSET_LIST_KEY },
          IDEA_LISTS,
        ]
      }
      // A document read in the background — a scraped page (CON-222), and the
      // PDF pipeline once it publishes these too. The event carries the status
      // and some counts, never the text, so the only thing to do with it is
      // refetch: the row's word count and the open editor both read `content`.
      if (event.type !== 'asset.updated') return []
      // One filter, not two: an open document's key nests under the list's
      // (`['assets', id]`), so this reaches the row and the editor both.
      return [{ queryKey: ASSETS_KEY }]
    }

    case 'zernioAccount':
      // All five (attached, attach_failed, updated, disconnected, revived)
      // change which accounts are publishable, which is the same set of reads.
      return event.type.startsWith('zernio.account.') ? ZERNIO_SURFACES : []

    case 'zernioSync':
      if (event.type === 'zernio.sync.failed') return ZERNIO_SURFACES
      if (
        event.type === 'zernio.sync.ok' &&
        syncChangedAnything(event.payload)
      ) {
        return ZERNIO_SURFACES
      }
      return []

    // `ideas.deleted`, after a bulk delete (CON-389): the rows are gone from
    // every list, and an asset row counts its ideas per verdict.
    case 'ideaLists':
      return [IDEA_LISTS, { queryKey: ASSET_LIST_KEY }]

    // A shared smart group was saved, changed or deleted by somebody else.
    case 'savedViews':
      return subject.surface === 'ideas'
        ? [{ queryKey: IDEA_VIEWS_KEY }]
        : subject.surface === 'assets'
          ? [{ queryKey: ASSET_VIEWS_KEY }]
          : []

    // The subscription changed, or the plan it grants did: checkout finished,
    // a downgrade landed, a payment failed. Both reads, because the plan read
    // carries the gate and the billing read carries the money, and either can
    // be the one a screen is waiting on — `/plans` after checkout waits on the
    // first. The assessments come along because each read carries the post's
    // run allowance (CON-438), and the plan is what sets it.
    case 'plan':
      return [
        { queryKey: ENTITLEMENTS_KEY },
        { queryKey: BILLING_KEY },
        { queryKey: ['postAssessment'] },
      ]

    // A brand read moved on (CON-399). The event never carries the proposal,
    // so the run is read again — which is also how a page watching it learns
    // that it is ready. The list is what resumes a read in another tab.
    case 'brandDistill':
      return [
        { queryKey: distillRunKey(subject.id) },
        { queryKey: DISTILL_LIST_KEY },
      ]

    // A connect link moved on (CON-616): its recipient opened it, signed in,
    // failed or connected, or another owner resent, extended or revoked it.
    // The event says only which link, so every link read goes stale — the
    // lists and the details are one key. A link that connected brings an
    // account with it, so the account reads come along: Platform Settings
    // shows the new row without a reload.
    case 'connectInvite':
      return [{ queryKey: CONNECT_INVITES_KEY }, ...ZERNIO_SURFACES]

    case 'unknown':
      return []
  }
}

/**
 * Whether a write this tab is applying to the filtered query should hold an
 * event's refetch back (see `localWriteKey`).
 *
 * Matched exactly, so a write on the media list never holds back a refetch of
 * the post above it — that one has nobody to catch it up afterwards. A filter
 * that names no key (the shape-matched post lists) is never held.
 */
export function heldByLocalWrite(
  client: QueryClient,
  filters: QueryFilters,
): boolean {
  if (!filters.queryKey) return false
  return (
    client.isMutating({
      mutationKey: localWriteKey(filters.queryKey),
      exact: true,
    }) > 0
  )
}

/**
 * What to refetch after the stream comes back from a drop.
 *
 * There is no replay — the server holds no log — so a reconnect can't ask what
 * it missed, and the gap has no upper bound. The only correct move is to assume
 * everything the stream covers is stale. This list is therefore the union of
 * every target above, and it has to be updated alongside them — a test walks
 * every event through `invalidationsFor` and fails on a target left out.
 *
 * Deliberately not `invalidateQueries()` with no filter: that would sweep in
 * settings, tags and the session, none of which this stream reports on.
 */
export const RECONCILE_FILTERS: QueryFilters[] = [
  { queryKey: ['post'] },
  // Outside the post's own key, so an autosave doesn't refetch them.
  { queryKey: ['postVersions'] },
  { queryKey: ['postNotes'] },
  // Covers the list and every open document — `assetKey` nests under it.
  { queryKey: ASSETS_KEY },
  { queryKey: ['postAssessment'] },
  { queryKey: ['campaigns'] },
  // Asset analyses distil ideas in the background (CON-364).
  IDEA_LISTS,
  WORKSPACE_POST_LIST,
  // A message relinked, or new numbers, while the stream was down (CON-641).
  MESSAGE_FIGURES,
  // A teammate's run that ended while the stream was down (CON-459).
  ASSISTANT_THREADS,
  ...ZERNIO_SURFACES,
  // A checkout or a plan change that landed while the stream was down.
  { queryKey: ENTITLEMENTS_KEY },
  { queryKey: BILLING_KEY },
  // A brand read that finished meanwhile. The runs and their list, not the
  // starter questions beside them, which no event moves.
  { queryKey: [...DISTILLS_KEY, 'run'] },
  { queryKey: DISTILL_LIST_KEY },
  // A connect link opened, failed or connected meanwhile (CON-616).
  { queryKey: CONNECT_INVITES_KEY },
]
