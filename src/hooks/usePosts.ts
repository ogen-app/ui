import {
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { useCallback, useMemo, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import {
  cancelPost,
  clonePost,
  createPost,
  deletePost,
  detachPost,
  getPostPiece,
  NOT_IN_PIECE,
  shiftPiece,
  listCampaignPosts,
  listPosts,
  schedulePost,
  updatePost,
} from '@/services/api/posts'
import {
  invalidateCampaignPosts,
  invalidatePostLists,
  withHeldSources,
} from '@/lib/postCache'
import { refusedThreadCap, type DuplicateTarget } from '@/lib/threadSplit'
import { formatNumber } from '@/lib/intl'
import { postStatusLabel } from '@/lib/postStatusLabel'
import { waitForCancel } from '@/lib/waitForCancel'
import { atDefaultTime } from '@/lib/postSchedule'
import {
  carryOntoOpenEdit,
  fieldsAltered,
  withChange,
} from '@/lib/openPostEdits'
import { postKey } from '@/hooks/usePost'
import {
  memberIdsOf,
  messageMatesOf,
  refreshAdaptations,
} from '@/lib/adaptationsCache'
import { forgetFailedCovers } from '@/lib/failedCovers'
import { PRESIGN_REFRESH_MS } from '@/lib/presignedUrls'
import {
  CAMPAIGN_SUMMARIES_KEY,
  campaignPostsKey,
  filteredCampaignPostsKey,
  filteredWorkspacePostsKey,
  pieceKey,
  WORKSPACE_POSTS_KEY,
} from '@/lib/queryKeys'
import { selectStreamedPosts, useAssistantStore } from '@/stores/assistantStore'
import { toast } from '@/stores/toastStore'
import type { StreamedPost } from '@/types/assistant'
import type {
  PieceDetail,
  PieceMember,
  Post,
  PostPayload,
  ShiftResult,
} from '@/types/posts'
import { landing } from '@/lib/pieceMove'
import { ApiError } from '@/services/api/errors'

/**
 * How a post list keeps its covers drawable. Each row's `cover_url` is a
 * presigned GET (CON-247/368), signed against a 10-minute window and valid at
 * least 15 minutes past the read (CON-547), and neither list has a range, so
 * paging the calendar never refetches it. A refetch inside the window brings
 * the same URLs back and the browser draws them from its cache; the interval
 * crosses into the next window, so each cover is downloaded about once per
 * window a calendar stays open.
 *
 * The interval covers a calendar left open; it pauses in a background tab, so
 * focus covers the tab coming back — without it, a tab away for more than
 * fifteen minutes would draw expired covers for up to another ten. The app
 * default leaves focus refetching off, so these lists opt in, and only once
 * the data is 30 seconds old (stated here rather than inherited, because it is
 * what the focus rule means).
 */
/**
 * A list's rows, with the failures of the covers it carries forgotten so each
 * gets another try — see `lib/failedCovers`.
 */
function withCoversRetried(rows: Post[]): Post[] {
  forgetFailedCovers(rows.map((p) => p.cover_url))
  return rows
}

const COVER_REFRESH = {
  refetchInterval: PRESIGN_REFRESH_MS,
  refetchIntervalInBackground: false,
  refetchOnWindowFocus: true,
  staleTime: 30_000,
} as const

/** Stable identity: the default is part of the Query key. */
const NO_PARAMS: Record<string, string> = {}

/**
 * The campaign's posts, with any the assistant is generating right now folded
 * in. The content-plan flow persists each draft as it writes it and streams it
 * ahead of the refetch, so the calendar fills in live instead of jumping at
 * the end of a multi-minute turn. Streamed rows carry the id they were saved
 * under, so the refetched copy replaces them without a flicker.
 */
export function useCampaignPosts(
  campaignId: string,
  /** The posts filter's query (`lib/postFilter`); none asks for every post. */
  params: Record<string, string> = NO_PARAMS,
) {
  const filtered = Object.keys(params).length > 0
  const query = useQuery({
    queryKey: filtered
      ? filteredCampaignPostsKey(campaignId, params)
      : campaignPostsKey(campaignId),
    queryFn: () =>
      listCampaignPosts(campaignId, params).then(withCoversRetried),
    enabled: !!campaignId,
    ...COVER_REFRESH,
  })

  const streamed = useAssistantStore(selectStreamedPosts(campaignId))
  const data = useMemo(() => {
    // A filtered read is the server's answer to the filter; a draft still
    // streaming may not match it, so it waits for the refetch.
    if (filtered || streamed.length === 0) return query.data
    const saved = query.data ?? []
    const known = new Set(saved.map((p) => p.id))
    const pending = streamed
      .filter((p) => !known.has(p.id))
      .map((p) => draftPost(p, campaignId))
    return pending.length === 0 ? saved : [...saved, ...pending]
  }, [query.data, streamed, campaignId, filtered])

  return { ...query, data }
}

/**
 * Every post in the workspace that belongs to a campaign still in play — what
 * the workspace calendar is drawn from.
 *
 * One request, not one per campaign: `GET /api/posts` returns the tenant's
 * posts hydrated, and the client already reads it for another cross-campaign
 * question (the auto-publish allowlist), under a key that
 * every post write already invalidates and patches (`lib/postCache`). So the
 * grid stays in step with an edit made anywhere in the app for free, and a
 * campaign's own calendar and this one can be open in two tabs without either
 * going stale behind the other.
 *
 * Two things it deliberately does not do.
 *
 * **It does not ask for a range.** The endpoint takes no parameters, so this is
 * the whole workspace's posts however few weeks are on screen — hydrated
 * bodies, campaigns, platforms and assets included. That is the honest cost of
 * having the view at all today; a `?from=&to=` read is the fix, and it is filed as an
 * open question rather than worked around here with N campaign-scoped requests,
 * which is the N+1 CON-152 removed from the Campaigns list.
 *
 * **It does not fold in the assistant's streamed drafts**, which
 * `useCampaignPosts` does. A content plan is generated inside one campaign and
 * watched on that campaign's calendar; the rows land here on the invalidation
 * that follows the turn. Reaching into every open thread to collect them would
 * mean building an aggregate the store has no stable identity for, to show a
 * few minutes of a process that is happening on another screen.
 *
 * Archived campaigns are filtered out rather than asked about: `GET /api/posts`
 * has no archive filter, but each post carries its hydrated campaign, so the
 * `archived_at` stamp is already here. A post whose campaign came back
 * unhydrated is kept — that is a gap in the payload, not evidence the campaign
 * was put away (CON-156).
 */
export function useWorkspacePosts(
  /** The posts filter's query (`lib/postFilter`); none asks for every post. */
  params: Record<string, string> = NO_PARAMS,
  /** False holds the request — a reader that only sometimes needs the list. */
  enabled = true,
) {
  const filtered = Object.keys(params).length > 0
  const query = useQuery({
    enabled,
    queryKey: filtered
      ? filteredWorkspacePostsKey(params)
      : WORKSPACE_POSTS_KEY,
    queryFn: () => listPosts(params).then(withCoversRetried),
    ...COVER_REFRESH,
  })

  const data = useMemo(
    () => query.data?.filter((p) => !p.campaign?.archived_at),
    [query.data],
  )

  return { ...query, data }
}

/**
 * Every post of one message, for the calendar's peek (CON-637). Keyed by the
 * message and asked through the post it was opened from, which is the only
 * address the endpoint takes. Refreshed like the lists it opens over — the
 * thumbnails are presigned like `cover_url` — and, being under
 * `WORKSPACE_POSTS_KEY`, by every write that refreshes them.
 */
export function usePiece(pieceId: string | null, fromPostId: string | null) {
  return useQuery<PieceDetail>({
    enabled: pieceId !== null && fromPostId !== null,
    queryKey: pieceKey(pieceId ?? ''),
    queryFn: () =>
      getPostPiece(fromPostId!).then((detail) => ({
        ...detail,
        posts: withCoversRetried(detail.posts),
      })),
    ...COVER_REFRESH,
  })
}

/** Fills a streamed draft out to a `Post` the calendar and list can render. */
function draftPost(streamed: StreamedPost, campaignId: string): Post {
  return {
    ...streamed,
    campaign_id: campaignId,
    social_account_id: '',
    // A streamed draft is being written, not published — it has no chain yet.
    thread_segments: [],
    media_urls: [],
    published_at: null,
    published_url: '',
    brand_voice_id: null,
    brand_audience_id: null,
    first_comment: '',
    first_comment_delay_minutes: 0,
    first_comment_status: null,
    content_format: null,
    grounding_mode: null,
    status: 'draft',
    cta_type: 'none',
    cta_url: '',
    target_audience_notes: '',
    used_asset_ids: [],
    created_by: '',
    created_at: '',
    updated_at: '',
    campaign: null,
    platform: null,
    used_assets: [],
    campaign_type_phase: null,
  }
}

function useCreatePost() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (payload: PostPayload) => createPost(payload),
    // The payload's campaign rather than one bound to the hook: the workspace
    // calendar picks it per click.
    onSuccess: (_post, payload) => {
      invalidateCampaignPosts(qc, payload.campaign_id)
      // An idea's post count and its MADE INTO list count this post (CON-470).
      void qc.invalidateQueries({ queryKey: ['ideas'] })
    },
  })
}

/**
 * Returns a handler that creates a blank post in the campaign and navigates to
 * its editor. Shared by the campaign header action, the empty-state buttons and
 * the calendar (which passes the clicked day so the post lands on that date).
 *
 * Note the explicit `Date` parameter: wiring this straight to `onClick` would
 * pass a MouseEvent, so button call sites must use `onClick={() => addPost()}`.
 * TypeScript rejects the bare form.
 */
export function useAddPost(campaignId: string) {
  const addPostTo = useAddPostTo()
  return useCallback(
    (day?: Date) => addPostTo(campaignId, day),
    [addPostTo, campaignId],
  )
}

/**
 * `useAddPost` with the campaign named per call — for the workspace calendar,
 * where the grid has no campaign and the user picks one for each post.
 */
export function useAddPostTo() {
  const createPost = useCreatePost()
  const navigate = useNavigate()
  // One post per press: a double click lands before the button can redraw.
  const creating = useRef(false)
  return useCallback(
    (campaignId: string, day?: Date) => {
      if (creating.current) return
      creating.current = true
      const scheduled_at = day ? atDefaultTime(day) : undefined
      createPost.mutate(
        { campaign_id: campaignId, scheduled_at },
        {
          onSuccess: (post) => {
            navigate({
              to: '/campaigns/$campaignId/posts/$postId',
              params: { campaignId, postId: post.id },
            })
          },
          onSettled: () => {
            creating.current = false
          },
        },
      )
    },
    [createPost, navigate],
  )
}

/**
 * Copies a post into a new draft in the same campaign, on its own platform or
 * another of the campaign's, and opens it.
 *
 * The server's clone (`POST /api/posts/:id/clone`) rather than a create built
 * here: it copies the files, which no client create can, and it is the one
 * place a long post becomes a thread on the way to X or Threads (CON-555,
 * CON-558) — a draft that would otherwise land failing its Length check. The
 * copy is an unscheduled draft; the original's date, permalink and publishing
 * outcome stay with the post that went out.
 *
 * A copy on the same platform keeps the "(copy)" suffix so the two are told
 * apart in a list; one on another platform is named by the server, after the
 * network it went to. An untitled post copies to an untitled draft.
 *
 * It navigates rather than landing the draft silently — a copy you are not
 * taken to is indistinguishable from a button that did nothing.
 *
 * `link` makes the copy an adaptation (CON-639): it joins the message,
 * always copied from the message's original — whichever of its posts the
 * pick was made on — and keeps the original's title, so it reads the same.
 */
export function useDuplicatePost(campaignId: string) {
  const navigate = useNavigate()
  const qc = useQueryClient()
  const { t } = useTranslation()

  const clone = useMutation({
    // Worded below: a thread too long to make is the reason, not a failure.
    meta: { errorToast: false },
    mutationFn: ({
      post,
      target,
      link,
    }: {
      post: Post
      target: DuplicateTarget
      link: boolean
    }) => {
      const target_ = {
        target_platform_id: target.platformId,
        target_post_type: target.postType,
        ...(target.accountId && { target_social_account_id: target.accountId }),
      }
      if (link)
        return clonePost(post.piece?.original_post_id ?? post.id, {
          ...target_,
          link: true,
          title: null,
        })
      const sameNetwork = target.platformId === post.platform_id
      const source = post.title.trim()
      return clonePost(post.id, {
        ...target_,
        title: !sameNetwork
          ? null
          : source
            ? t('posts.duplicate.titleSuffix', { title: source })
            : '',
      })
    },
    onSuccess: (created, { post, link }) => {
      if (link) {
        // Every post of the message names the new one in its strip, and the
        // copy carries the original's idea links.
        void refreshAdaptations(qc, {
          campaignId,
          memberIds: [...memberIdsOf(post.piece), post.id, created.id],
          openPostId: post.id,
        })
        void qc.invalidateQueries({ queryKey: ['ideas'] })
      } else {
        invalidateCampaignPosts(qc, campaignId)
      }
      toast.success(
        t(link ? 'posts.adaptations.adapt.created' : 'posts.duplicate.success'),
      )
      void navigate({
        to: '/campaigns/$campaignId/posts/$postId',
        params: { campaignId, postId: created.id },
      })
    },
    onError: (error) => {
      const max = refusedThreadCap(error)
      toast.error(
        max === null
          ? t('posts.duplicate.error')
          : t('posts.duplicate.tooLong', { max: formatNumber(max) }),
      )
    },
  })

  const { mutate } = clone
  const run = useCallback(
    (post: Post, target: DuplicateTarget, { link = false } = {}) =>
      mutate({ post, target, link }),
    [mutate],
  )

  return { run, running: clone.isPending }
}

/**
 * Saving a post, painting the change into the list the caller is looking at.
 *
 * `campaignId` is `null` on the workspace calendar, which is reading every
 * campaign's posts at once (`useWorkspacePosts`) and so has no single campaign
 * list to paint. The optimistic patch then lands in the workspace-wide key
 * instead — the same rows under their other root, which nothing reaches by
 * prefix from the campaign side.
 *
 * Either way the settle names a campaign: the one passed in, or the one the
 * payload carries, which `postToPayload` always fills. That matters for a drag
 * on the workspace grid — the post moved in *its* campaign, and that campaign's
 * own calendar has to hear about it. `invalidateCampaignPosts` covers the
 * workspace key and the summaries roll-up alongside it, so one call keeps all
 * three in step.
 */
/**
 * Every post update, so a screen can tell an optimistic value in the list
 * from one the server has taken (CON-485).
 */
export const UPDATE_POST_KEY = ['posts', 'update'] as const

/** Puts a change made outside the editor onto its copy, and its held edit. */
function changeInEditor(
  qc: QueryClient,
  id: string,
  from: Partial<Post>,
  to: Partial<Post>,
): void {
  if (carryOntoOpenEdit(id, from, to)) return
  qc.setQueryData<Post>(
    postKey(id),
    (held) => held && withChange(held, from, to),
  )
}

/** `post`'s own values for the fields `of` has. */
function pick(post: Partial<Post>, of: Partial<Post>): Partial<Post> {
  const picked: Partial<Post> = {}
  for (const key of Object.keys(of) as (keyof Post)[])
    Object.assign(picked, { [key]: post[key] })
  return picked
}

/**
 * One of many: a bulk action runs a mutation per post and refreshes the lists
 * itself once the last is in. Left to each, every one would cancel and restart
 * the refetch the one before it began.
 */
type SweepOption = { partOfSweep?: boolean }

export function useUpdatePost(
  campaignId: string | null,
  { partOfSweep = false }: SweepOption = {},
) {
  const qc = useQueryClient()
  const listKey = campaignId
    ? campaignPostsKey(campaignId)
    : WORKSPACE_POSTS_KEY
  return useMutation({
    mutationKey: UPDATE_POST_KEY,
    mutationFn: ({ id, payload }: { id: string; payload: PostPayload }) =>
      updatePost(id, payload),
    onMutate: async ({ id, payload }) => {
      // Exact: only this key is painted, and the peek's read sits under the
      // workspace's by prefix (`pieceKey`).
      await qc.cancelQueries({ queryKey: listKey, exact: true })
      const prev = qc.getQueryData<Post[]>(listKey)
      if (prev) {
        qc.setQueryData<Post[]>(
          listKey,
          prev.map((p) => (p.id === id ? { ...p, ...payload } : p)),
        )
      }
      // The editor's copy at once, not only when the answer is in: opened in
      // between, it would build its edits on the post from before the change.
      const row =
        prev?.find((p) => p.id === id) ?? qc.getQueryData<Post>(postKey(id))
      const before = row ? fieldsAltered(row, payload) : {}
      changeInEditor(qc, id, before, payload)
      return { prev, before }
    },
    // The rollback only. The toast comes from the mutation cache default
    // (CON-164): without it this rollback is the *entire* visible effect of a
    // refused update, so a dragged post snapping back reads as a UI glitch
    // rather than as the server saying no.
    onError: (_err, { id, payload }, ctx) => {
      if (ctx?.prev) qc.setQueryData(listKey, ctx.prev)
      if (ctx) changeInEditor(qc, id, pick(payload, ctx.before), ctx.before)
    },
    // The editor's copy too, when there is one. Its autosave sends the whole
    // post, so opened on the copy from before a drag it would put the old date
    // back with the next keystroke. Typed in meanwhile, it keeps the words,
    // which are newer than this answer, and takes only what changed here.
    onSuccess: (saved, { id }, ctx) => {
      if (carryOntoOpenEdit(id, ctx.before, saved)) return
      qc.setQueryData<Post>(
        postKey(id),
        (held) => held && withHeldSources(saved, held),
      )
    },
    onSettled: (_post, _err, { payload }) => {
      if (partOfSweep) return
      invalidateCampaignPosts(qc, campaignId ?? payload.campaign_id)
    },
  })
}

/**
 * Takes one post out of its message (CON-640), as one of an Unlink sweep: the
 * sweep refreshes the lists once its last detach is in. A post already out
 * of one — its message dissolved under an earlier detach, or someone else's —
 * is done, not refused.
 */
export function useDetachPost() {
  const { t } = useTranslation()
  return useMutation({
    meta: { errorTitle: t('campaigns.bulk.unlinkFailed') },
    mutationFn: ({ id, workspaceId }: { id: string; workspaceId?: string }) =>
      detachPost(id, workspaceId).catch((err: unknown) => {
        if (
          err instanceof ApiError &&
          err.status === 404 &&
          err.code === NOT_IN_PIECE
        )
          return
        throw err
      }),
  })
}

/**
 * Schedules a post at the date it already holds, promoting a draft on the way
 * — the posts list's bulk Schedule (CON-673). The answer is not painted here:
 * the sweep refreshes the lists once every post has one.
 */
export function useSchedulePost() {
  const { t } = useTranslation()
  return useMutation({
    meta: { errorTitle: t('campaigns.bulk.scheduleFailed') },
    mutationFn: ({ id, scheduledAt }: { id: string; scheduledAt: string }) =>
      schedulePost(id, scheduledAt, { allowPromote: true }),
  })
}

/**
 * Pulls a scheduled post back to draft through the cancel endpoint — the
 * posts list's bulk Move to draft (CON-673). The endpoint answers 202 while
 * the post stays `scheduled`, so this resolves only once the worker has
 * landed it in draft (`waitForCancel`), and fails — saying why — when it
 * hasn't by the deadline or landed somewhere else. The sweep refreshes the
 * lists after.
 */
export function useCancelToDraft() {
  const { t } = useTranslation()
  return useMutation({
    meta: { errorTitle: t('campaigns.bulk.moveToDraftFailed') },
    mutationFn: async ({
      id,
      workspaceId,
    }: {
      id: string
      /** The workspace the sweep started in; every request names it. */
      workspaceId?: string
    }) => {
      await cancelPost(id, 'draft', workspaceId)
      const landed = await waitForCancel(id, workspaceId)
      if (landed === 'timeout')
        throw new Error(t('campaigns.bulk.moveToDraftUnconfirmed'))
      if (landed.status !== 'draft')
        throw new Error(
          t('campaigns.bulk.moveToDraftRaced', {
            status: postStatusLabel(t, landed.status),
          }),
        )
    },
  })
}

/**
 * Moves the rest of a message by the days its original was just dragged
 * (CON-638), through the server's one-request shift. Not optimistic: the
 * server decides who moves (`moved` / `skipped`), so the caller words its
 * toast from the answer. Every list and each moved post's editor copy are
 * refreshed — an open editor would otherwise write the old date back — and
 * so they are after a refusal, which means the message changed under us.
 */
export function useShiftPiece() {
  const qc = useQueryClient()
  const { t } = useTranslation()
  return useMutation<
    ShiftResult,
    Error,
    {
      pieceId: string
      campaignId: string
      days: number
      exceptPostId: string
      tz: string
      /** The posts asked to move, with their dates from before. */
      moves: readonly PieceMember[]
    }
  >({
    mutationFn: ({ pieceId, days, exceptPostId, tz }) =>
      shiftPiece(pieceId, { days, except_post_id: exceptPostId, tz }),
    meta: { errorTitle: t('calendar.move.failed') },
    onSuccess: (result, { days, moves }) => {
      for (const id of result.moved) {
        // The editor's copy takes the new date at once, as after a drag
        // (review on #375): an edit it holds unsaved, else the cached post an
        // edit would be built from before the refetch below lands. Either
        // would otherwise send the old date back with its next autosave.
        const before = moves.find((m) => m.post_id === id)?.scheduled_at
        if (before) {
          // The post's own spelling of the same moment, when it holds one:
          // `withChange` compares values, and two reads needn't format a
          // time alike.
          const cached = qc.getQueryData<Post>(postKey(id))?.scheduled_at
          const from = {
            scheduled_at:
              cached && Date.parse(cached) === Date.parse(before)
                ? cached
                : before,
          }
          const to = { scheduled_at: landing(before, days).toISOString() }
          if (!carryOntoOpenEdit(id, from, to)) {
            qc.setQueryData<Post>(
              postKey(id),
              (held) => held && withChange(held, from, to),
            )
          }
        }
        void qc.invalidateQueries({ queryKey: postKey(id) })
      }
    },
    // Awaited, unlike `invalidateCampaignPosts`: the caller keeps its "would
    // land here" lines up until the rows that replace them have arrived, so
    // nothing flickers between the two.
    onSettled: (_result, _err, { campaignId }) =>
      Promise.all([
        qc.invalidateQueries({ queryKey: campaignPostsKey(campaignId) }),
        qc.invalidateQueries({ queryKey: CAMPAIGN_SUMMARIES_KEY }),
        qc.invalidateQueries({ queryKey: WORKSPACE_POSTS_KEY }),
      ]),
  })
}

/**
 * Everything that counted a post, or listed it, once it is gone — and the
 * posts it shared a message with (`mates`, `messageMatesOf` read before the
 * delete), whose strips still name it (CON-639).
 */
export function refreshAfterDelete(
  qc: QueryClient,
  campaignId: string | null,
  mates: readonly string[] = [],
): void {
  for (const id of mates)
    void qc.invalidateQueries({ queryKey: postKey(id), exact: true })
  if (campaignId) {
    invalidateCampaignPosts(qc, campaignId)
  } else {
    invalidatePostLists(qc)
    void qc.invalidateQueries({ queryKey: CAMPAIGN_SUMMARIES_KEY })
  }
  // An idea's post count, its used filter and its MADE INTO list all counted
  // this post (CON-485) — from the dialog and the bulk bar alike.
  void qc.invalidateQueries({ queryKey: ['ideas'] })
}

/**
 * `null` is the workspace's list, whose rows come from every campaign: the
 * deleted post's campaign isn't known here, so every post list is marked
 * stale instead of one campaign's.
 */
export function useDeletePost(
  campaignId: string | null,
  { partOfSweep = false }: SweepOption = {},
) {
  const qc = useQueryClient()
  const { t } = useTranslation()
  return useMutation({
    // Keeps the wording `DeletePostDialog` used to supply itself: the server's
    // reason for refusing lands in the description under a title that names
    // what the user was trying to do.
    meta: { errorTitle: t('posts.delete.failed') },
    mutationFn: (id: string) => deletePost(id),
    onMutate: (id) => ({ mates: messageMatesOf(qc, [id]) }),
    onSuccess: (_done, _id, ctx) => {
      if (!partOfSweep) refreshAfterDelete(qc, campaignId, ctx?.mates)
    },
  })
}
