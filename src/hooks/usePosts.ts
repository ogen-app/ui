import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { useCallback, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import {
  createPost,
  deletePost,
  listCampaignPosts,
  listPosts,
  updatePost,
} from '@/services/api/posts'
import { invalidateCampaignPosts, invalidatePostLists } from '@/lib/postCache'
import { atDefaultTime } from '@/lib/postSchedule'
import { forgetFailedCovers } from '@/lib/failedCovers'
import { PRESIGN_REFRESH_MS } from '@/lib/presignedUrls'
import {
  CAMPAIGN_SUMMARIES_KEY,
  campaignPostsKey,
  filteredCampaignPostsKey,
  filteredWorkspacePostsKey,
  WORKSPACE_POSTS_KEY,
} from '@/lib/queryKeys'
import { selectStreamedPosts, useAssistantStore } from '@/stores/assistantStore'
import { toast } from '@/stores/toastStore'
import type { StreamedPost } from '@/types/assistant'
import type { Post, PostPayload } from '@/types/posts'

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
) {
  const filtered = Object.keys(params).length > 0
  const query = useQuery({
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
  return useCallback(
    (campaignId: string, day?: Date) => {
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
        },
      )
    },
    [createPost, navigate],
  )
}

/**
 * What a copy of a post starts life as (CON-251).
 *
 * Built field by field rather than through `postToPayload`, because what
 * carries over is a decision and not a round-trip: the payload names exactly
 * what the copy is *about* — the words, the channel, the call to action and the
 * documents it was written from — and everything left out is left out on
 * purpose.
 *
 * - **The schedule and the status** belong to the post that went out, so the
 *   copy starts as an unscheduled draft rather than inheriting a date in the
 *   past.
 * - **`media_urls`** is the server's rendering of the original's attachments.
 *   Copying the strings would give the new post a calendar thumbnail of files
 *   it does not have — attachments are their own resource, uploaded per post,
 *   and nothing on the API copies them.
 * - **`published_at`, `publisher_post_id` and `published_url`** are the
 *   server's, and naming them here would claim the copy is the thing that was
 *   published — the last one literally: a draft carrying the original's
 *   permalink would offer a "view post" link to somebody else's post.
 *
 * The account *is* carried: a repurposed post almost always goes out as the
 * same one, and a picker that has to tolerate a disconnected value already
 * does.
 *
 * So is the first comment with its delay (CON-360) — the copy stays on the
 * original's platform, which is the one case the server's own clone carries
 * them in too. Its outcome (`first_comment_status` and the rest) is the
 * original's and stays behind, for the same reason `published_url` does.
 *
 * And the format (CON-329) and the series (CON-496): the shape a post took is
 * what made it worth repurposing, and the server's clone keeps both too.
 */
function duplicatePayload(post: Post, title: string): PostPayload {
  return {
    campaign_id: post.campaign_id,
    platform_id: post.platform_id,
    platform_post_type: post.platform_post_type,
    social_account_id: post.social_account_id,
    title,
    content: post.content,
    cta_type: post.cta_type,
    cta_url: post.cta_url,
    target_audience_notes: post.target_audience_notes,
    used_asset_ids: post.used_asset_ids,
    campaign_type_phase_id: post.campaign_type_phase_id,
    status: 'draft',
    scheduled_at: null,
    first_comment: post.first_comment,
    first_comment_delay_minutes: post.first_comment_delay_minutes,
    content_format: post.content_format,
    // Same campaign, so the series still belongs to it (CON-496).
    series_id: post.series_id ?? null,
  }
}

/**
 * Copies a post into a new draft in the same campaign, and opens it.
 *
 * The one forward move a published post has: `published` is terminal, so the
 * bottom bar's commit slot has no transition left to offer, and repurposing
 * what already worked is what people actually want next.
 *
 * It navigates rather than landing the draft silently — a copy you are not
 * taken to is indistinguishable from a button that did nothing.
 */
export function useDuplicatePost(campaignId: string) {
  const create = useCreatePost()
  const navigate = useNavigate()
  const { t } = useTranslation()

  const run = useCallback(
    (post: Post) => {
      // An untitled post copies to an untitled draft: "(copy)" on its own
      // names nothing, and the title is Ogen's own label on every platform
      // but YouTube.
      const source = post.title.trim()
      const title = source
        ? t('posts.duplicate.titleSuffix', { title: source })
        : ''
      create.mutate(duplicatePayload(post, title), {
        onSuccess: (created) => {
          toast.success(t('posts.duplicate.success'))
          void navigate({
            to: '/campaigns/$campaignId/posts/$postId',
            params: { campaignId, postId: created.id },
          })
        },
        onError: () => {
          toast.error(t('posts.duplicate.error'))
        },
      })
    },
    [create, navigate, campaignId, t],
  )

  return { run, running: create.isPending }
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

export function useUpdatePost(campaignId: string | null) {
  const qc = useQueryClient()
  const listKey = campaignId
    ? campaignPostsKey(campaignId)
    : WORKSPACE_POSTS_KEY
  return useMutation({
    mutationKey: UPDATE_POST_KEY,
    mutationFn: ({ id, payload }: { id: string; payload: PostPayload }) =>
      updatePost(id, payload),
    onMutate: async ({ id, payload }) => {
      await qc.cancelQueries({ queryKey: listKey })
      const prev = qc.getQueryData<Post[]>(listKey)
      if (prev) {
        qc.setQueryData<Post[]>(
          listKey,
          prev.map((p) => (p.id === id ? { ...p, ...payload } : p)),
        )
      }
      return { prev }
    },
    // The rollback only. The toast comes from the mutation cache default
    // (CON-164): without it this rollback is the *entire* visible effect of a
    // refused update, so a dragged post snapping back reads as a UI glitch
    // rather than as the server saying no.
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) qc.setQueryData(listKey, ctx.prev)
    },
    onSettled: (_post, _err, { payload }) => {
      invalidateCampaignPosts(qc, campaignId ?? payload.campaign_id)
    },
  })
}

/**
 * `null` is the workspace's list, whose rows come from every campaign: the
 * deleted post's campaign isn't known here, so every post list is marked
 * stale instead of one campaign's.
 */
export function useDeletePost(campaignId: string | null) {
  const qc = useQueryClient()
  return useMutation({
    // Keeps the wording `DeletePostDialog` used to supply itself: the server's
    // reason for refusing lands in the description under a title that names
    // what the user was trying to do.
    meta: { errorTitle: 'Unable to delete post' },
    mutationFn: (id: string) => deletePost(id),
    onSuccess: () => {
      if (campaignId) {
        invalidateCampaignPosts(qc, campaignId)
      } else {
        invalidatePostLists(qc)
        void qc.invalidateQueries({ queryKey: CAMPAIGN_SUMMARIES_KEY })
      }
      // An idea's post count, its used filter and its MADE INTO list all
      // counted this post (CON-485) — from the dialog and the bulk bar alike,
      // which deletes through this mutation one post at a time.
      void qc.invalidateQueries({ queryKey: ['ideas'] })
    },
  })
}
