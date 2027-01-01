import type { LineRun } from '@/types/assistant'
import type {
  PieceDetail,
  PieceSummary,
  ShiftResult,
  Post,
  PostAdvice,
  PostPayload,
  PostStatus,
  ThreadPreview,
} from '@/types/posts'
import { apiJson, apiVoid } from './http'
import { ApiError } from './errors'
import { lineRuns } from './assistant'

const BASE = '/api/posts'

// The two statuses a Scheduled post can be pulled back to via the cancel
// endpoint (mirrors CancelTarget in src/jobs/queues/cancel_zernio_job.go).
export type CancelTarget = 'ready_for_publish' | 'draft'

/**
 * A campaign's posts, narrowed by the posts filter (CON-472, `lib/postFilter`)
 * when one is given: the whole match, unpaged.
 */
export function listCampaignPosts(
  campaignId: string,
  params: Record<string, string> = {},
): Promise<Post[]> {
  const query = new URLSearchParams(params).toString()
  return apiJson<Post[]>(
    `/api/campaigns/${campaignId}/posts${query ? `?${query}` : ''}`,
    'Unable to fetch posts',
  )
}

/**
 * Every post in the workspace, hydrated. Unfiltered — the endpoint takes no
 * query parameters, so callers narrow client-side. Used where a question spans
 * campaigns (the auto-publish allowlist is workspace-wide, so switching it off
 * has to look at every campaign's scheduled posts, not just the open one).
 */
/**
 * Every campaign's posts, or those matching the posts filter
 * (`lib/postFilter`) — the campaign endpoint's params, `campaign_id` included.
 */
export function listPosts(
  params: Record<string, string> = {},
): Promise<Post[]> {
  const query = new URLSearchParams(params).toString()
  return apiJson<Post[]>(
    `${BASE}${query ? `?${query}` : ''}`,
    'Unable to fetch posts',
  )
}

/**
 * `workspaceId` names the workspace to read in when it isn't the tab's — a
 * poll that must stay where its sweep started (`waitForCancel`).
 */
export function getPost(id: string, workspaceId?: string): Promise<Post> {
  return apiJson<Post>(`${BASE}/${id}`, 'Unable to fetch post', {
    workspaceId,
  })
}

/**
 * Moves every post of a message by `days` calendar days, each keeping its time
 * of day in `tz` (`POST /api/pieces/:id/shift`, CON-633) — exactly when a
 * single post's date change would move it: published and scheduled posts and
 * undated ones stay, and are listed in `skipped`. One transaction.
 * `exceptPostId` leaves out the post the caller has just moved itself.
 * 404 `piece_not_found`, 422 `not_a_member`, 400 `invalid_days` (0 or past
 * ±365).
 */
export function shiftPiece(
  pieceId: string,
  body: { days: number; except_post_id?: string; tz?: string },
): Promise<ShiftResult> {
  return apiJson<ShiftResult>(
    `/api/pieces/${pieceId}/shift`,
    'Unable to move the posts',
    { method: 'POST', body },
  )
}

/** 404 code of `getPostPiece` for a post that has left its message. */
export const NOT_IN_PIECE = 'not_in_piece'

/** 422 of a save whose `caught_up_to_version_id` isn't the original's. */
export const VERSION_NOT_OF_ORIGINAL = 'version_not_of_original'

/** A posts endpoint's refusal code, when it sent one. */
export function postErrorCode(err: unknown): string | undefined {
  return err instanceof ApiError ? err.code : undefined
}

/**
 * Every post of the message `postId` is in (`GET /api/posts/:id/piece`,
 * CON-632): full posts in member order — the scheduled ones by date, then the
 * unscheduled, each by creation. 404 `not_in_piece` when it is in none.
 */
export function getPostPiece(postId: string): Promise<PieceDetail> {
  return apiJson<PieceDetail>(
    `${BASE}/${postId}/piece`,
    'Unable to load these posts',
  )
}

/**
 * Takes a post out of its message (`POST /api/posts/:id/piece/detach`,
 * CON-633); it stays a post on its own. An original hands its role to the
 * earliest post left, and a message left with one post dissolves — so a
 * second post of the same message may answer 404 `not_in_piece`.
 *
 * `workspaceId` pins the workspace the sweep started in: its detaches run
 * one after another, and one sent after the tab switched would otherwise
 * act in the new workspace.
 */
export function detachPost(
  postId: string,
  workspaceId?: string,
): Promise<void> {
  return apiVoid(`${BASE}/${postId}/piece/detach`, 'Unable to unlink post', {
    method: 'POST',
    workspaceId,
  })
}

/**
 * Links posts written separately into this post's message as adaptations
 * (`POST /api/posts/:id/piece/link`, CON-633): all or nothing, up to 20. An
 * adaptation's call links them to its original. Answers the message as a
 * post read carries it.
 */
export function linkToPiece(
  postId: string,
  postIds: string[],
): Promise<PieceSummary> {
  return apiJson<PieceSummary>(
    `${BASE}/${postId}/piece/link`,
    'Unable to link the posts',
    { method: 'POST', body: { post_ids: postIds } },
  )
}

/** Makes this post its message's original (`…/piece/original`, CON-633). */
export function makeOriginal(postId: string): Promise<PieceSummary> {
  return apiJson<PieceSummary>(
    `${BASE}/${postId}/piece/original`,
    'Unable to make this the original',
    { method: 'POST' },
  )
}

/** Why a post looks like the same message (`…/piece/suggestions`). */
export type PieceSuggestionReason =
  'same_idea' | 'same_title' | 'similar_title' | 'similar_opening'

export type PieceSuggestion = {
  post: Post
  reasons: PieceSuggestionReason[]
  /** Already in another message: it can't be linked until unlinked there. */
  in_other_piece: boolean
}

/**
 * Posts of the campaign that look like the same message (CON-633): at most
 * ten, by shared idea, title or opening. No model call.
 */
export function pieceSuggestions(postId: string): Promise<PieceSuggestion[]> {
  return apiJson<{ items: PieceSuggestion[] | null }>(
    `${BASE}/${postId}/piece/suggestions`,
    'Unable to load suggestions',
  ).then((r) => r.items ?? [])
}

/** One account to adapt to (CON-634). */
export type AdaptTarget = {
  platform_id: string
  post_type?: string
  social_account_id?: string
}

/** `rewrite` writes each draft for its platform; `copy` copies the text. */
export type AdaptMode = 'rewrite' | 'copy'
/** When the drafts go out, relative to the original. */
export type AdaptSchedule = 'spread' | 'same_time' | 'unscheduled'

/**
 * A target the request couldn't make, by why. A `thread_too_long` also says
 * how many posts the thread would have and may have, as clone's 422 does
 * (CON-657).
 */
export type AdaptFailure = {
  target: AdaptTarget
  code: string
  posts?: number
  max_posts?: number
}

/** A draft as a dry run proposes it. */
export type AdaptDraft = {
  target: AdaptTarget
  content: string
  scheduled_at: string | null
}

export type AdaptResult = {
  /** The drafts made, in request order; absent on a dry run. */
  posts: Post[]
  /** What a dry run would make; absent on a real run. */
  drafts: AdaptDraft[]
  failed: AdaptFailure[]
}

/**
 * Adapts the message's original to several accounts in one request
 * (`POST /api/posts/:id/adapt`, CON-634) — called on an adaptation, it still
 * adapts the original. Synchronous; up to 8 targets. A dry run makes nothing
 * and is free: it proposes the drafts and their dates.
 */
export function adaptPost(
  postId: string,
  body: {
    targets: AdaptTarget[]
    mode: AdaptMode
    schedule: AdaptSchedule
    dry_run?: boolean
  },
): Promise<AdaptResult> {
  return apiJson<Partial<AdaptResult>>(
    `${BASE}/${postId}/adapt`,
    'Unable to adapt the post',
    { method: 'POST', body },
  ).then((r) => ({
    posts: r.posts ?? [],
    drafts: r.drafts ?? [],
    failed: r.failed ?? [],
  }))
}

/**
 * A run the original changed, and the 1-based paragraph of its current text
 * where the run starts — `null` for lines removed, and for a text too long to
 * compare by lines (CON-668).
 */
export type OriginalChange = LineRun & { paragraph: number | null }

/** What changed in the original, and who last changed its text. */
export type OriginalDiff = {
  changes: OriginalChange[]
  /** `null` when none is known, or they have left the workspace. */
  changed_by: { id: string; name: string } | null
}

/**
 * What changed in the original since this adaptation was made or caught up
 * (`GET /api/posts/:id/original-diff`, CON-634), as runs of lines, with who
 * last changed it (CON-668).
 */
export function originalDiff(postId: string): Promise<OriginalDiff> {
  return apiJson<{ diff: unknown; changed_by?: unknown }>(
    `${BASE}/${postId}/original-diff`,
    'Unable to load the changes',
  ).then((r) => {
    const raw = Array.isArray(r.diff) ? r.diff : []
    // Paired with the runs before `lineRuns` drops the empty ones.
    const changes = raw.flatMap((item: unknown): OriginalChange[] => {
      const [run] = lineRuns([item]) ?? []
      if (!run) return []
      const paragraph = (item as { paragraph?: unknown }).paragraph
      return [
        {
          ...run,
          paragraph:
            typeof paragraph === 'number' && paragraph > 0 ? paragraph : null,
        },
      ]
    })
    const by = r.changed_by as { id?: unknown; name?: unknown } | null
    return {
      changes,
      changed_by:
        by && typeof by.id === 'string' && typeof by.name === 'string'
          ? { id: by.id, name: by.name }
          : null,
    }
  })
}

/** A carry-over's proposal: nothing is saved until the post is. */
export type CarryOver = {
  content: string
  from_version_id: string
  to_version_id: string
}

/**
 * Proposes this adaptation's text with the original's change carried over
 * (`POST /api/posts/:id/carry-over`, CON-634). Saves nothing; the save that
 * takes it sends `caught_up_to_version_id: to_version_id`.
 */
export function carryOver(postId: string): Promise<CarryOver> {
  return apiJson<CarryOver>(
    `${BASE}/${postId}/carry-over`,
    'Unable to carry the change over',
    { method: 'POST' },
  )
}

/**
 * Keeps this adaptation as it is (`POST /api/posts/:id/keep`, CON-634): it
 * is no longer behind. Answers the post.
 */
export function keepAsIs(postId: string): Promise<Post> {
  return apiJson<Post>(`${BASE}/${postId}/keep`, 'Unable to keep the post', {
    method: 'POST',
  })
}

/**
 * What `content` would publish as on `platformId`, without saving it
 * (CON-284 R2).
 *
 * Stateless, and it takes a body rather than a post id on purpose: the
 * question is asked of what is in the editor right now, which is usually
 * several keystrokes ahead of the stored row.
 *
 * This is the client's *only* account of where a thread breaks. The splitting
 * rules live in one place — `platforms.SplitThread` — and this is how we read
 * them, rather than by keeping a second copy here that a server deploy could
 * silently disagree with. The rules are particular (a CommonMark thematic
 * break alone on a line is a divider, except inside fenced code; with no
 * divider the body is packed to the ceiling rather than broken at every blank
 * line), and a client that guessed differently would draw a preview of a
 * thread nobody is going to publish. Each post comes back with where it sits
 * in the body, why it ends there and the gate's errors about it (CON-553).
 */
export function previewThread(
  content: string,
  platformId: string,
): Promise<ThreadPreview> {
  return apiJson<ThreadPreview>(
    `${BASE}/thread/preview`,
    'Unable to preview the thread',
    { method: 'POST', body: { content, platform_id: platformId } },
  )
}

/**
 * What `POST /api/posts/:id/thread/split` answers (CON-555): the post, now a
 * thread with a divider wherever a post ends, and the version to restore to
 * undo it.
 */
export type ThreadSplitResult = {
  post: Post
  /** How many posts the thread came to. */
  posts: number
  /** The version holding the body and type from before the split. */
  previous_version_number: number
  version_number: number
  /** Every file the post carries, all of them on post 1 now. */
  media_on_first_post: number
}

/**
 * Turns a long post into a thread, keeping every word (CON-555).
 *
 * The server splits the stored body — paragraphs, then sentences, then words —
 * writes a divider line wherever a post ends, sets the type to `thread` and
 * records a version, in one write. So the split is the server's like every
 * other one (see `previewThread`), and undo is one `restorePost` of
 * `previous_version_number`. It splits what is *stored*: flush pending edits
 * before calling.
 *
 * Refusals carry a `code`: 409 `post_locked`, `already_thread` and
 * `post_changed`; 422 `thread_unsupported`, `fits_one_post`, `no_body`,
 * `no_post_type`, and `thread_too_long` with `posts` and `max_posts`.
 */
export function splitThread(postId: string): Promise<ThreadSplitResult> {
  return apiJson<ThreadSplitResult>(
    `${BASE}/${postId}/thread/split`,
    'Unable to split the post into a thread',
    { method: 'POST' },
  )
}

/**
 * Copies a post into a new draft in the same campaign (`POST
 * /api/posts/:id/clone`) — media, sources, CTA, phase and first comment
 * included.
 *
 * `target_platform_id` retargets the copy, word for word, and
 * `target_post_type` picks its type; an empty one keeps the source's, or the
 * target's default when the source's is not offered there. A post that is not
 * a thread copied with `target_post_type: 'thread'` is split as it is copied,
 * exactly as `splitThread` splits one in place (CON-555), and over the cap it
 * is refused with the same 422 `thread_too_long`. `title: null` lets the
 * server name it — unchanged on the same platform, "<title> (Platform)" on
 * another.
 */
export function clonePost(
  postId: string,
  target: {
    target_platform_id?: string
    target_post_type?: string
    /**
     * The account the copy goes out through — another Telegram channel or
     * group, say (CON-589). Omitted leaves the copy without one, as before.
     */
    target_social_account_id?: string
    title?: string | null
    /**
     * The copy joins this post's message as an adaptation (CON-632), keeping
     * the title; the source becomes an original when it is in none. Omitted
     * is an unrelated copy, as before.
     */
    link?: boolean
  },
): Promise<Post> {
  return apiJson<Post>(
    `${BASE}/${postId}/clone`,
    'Unable to duplicate the post',
    { method: 'POST', body: target },
  )
}

/**
 * Changes the text of a published Telegram post in its chat — the caption, on
 * a media post — and keeps it as the post's text (CON-589). The server saves a
 * version before and after, under the post's lock. Refusals carry a code:
 * 422 `live_edit_unchanged` / `live_edit_empty` / `max_content_chars`, 409
 * `post_not_live` / `post_changed`, 502 `live_edit_failed` with Telegram's
 * reason.
 */
export function liveEditPost(id: string, content: string): Promise<Post> {
  return apiJson<Post>(`${BASE}/${id}/live-edit`, 'Unable to edit the post', {
    method: 'POST',
    body: { content },
  })
}

/**
 * Deletes a published Telegram post from its chat — possible for 48 hours
 * after it went out. The post stays `published`, with `unpublished_at` set.
 * 409 `unpublish_window_passed` once the 48 hours are over.
 */
export function unpublishPost(id: string): Promise<Post> {
  return apiJson<Post>(
    `${BASE}/${id}/unpublish`,
    'Unable to delete the post from Telegram',
    { method: 'POST' },
  )
}

/** A forum topic this workspace's posts on a Telegram account have used. */
export type TelegramTopic = { id: number; name: string; last_used_at: string }

/**
 * The topics used before on a Telegram supergroup account, newest first.
 * Telegram doesn't let apps list a group's topics, so this is Ogen's memory.
 */
export function listTelegramTopics(
  accountId: string,
): Promise<TelegramTopic[]> {
  return apiJson<TelegramTopic[]>(
    `/api/social-accounts/${encodeURIComponent(accountId)}/telegram-topics`,
    'Unable to load the topics',
  )
}

/**
 * What is worth fixing on a pin that doesn't stop it going out (CON-590): an
 * image that isn't 2:3, no alt text, no link, and other pins linking to the
 * same page within two days. Every other network answers an empty list.
 */
export function getPostAdvice(id: string): Promise<PostAdvice[]> {
  return apiJson<{ advice: PostAdvice[] | null }>(
    `${BASE}/${id}/advice`,
    'Unable to load the advice',
  ).then((r) => r.advice ?? [])
}

export function createPost(payload: PostPayload): Promise<Post> {
  return apiJson<Post>(BASE, 'Unable to create post', {
    method: 'POST',
    body: payload,
  })
}

/** `workspaceId` as `getPost`'s: for a write that must stay in its sweep's. */
export function updatePost(
  id: string,
  payload: PostPayload,
  workspaceId?: string,
): Promise<Post> {
  return apiJson<Post>(`${BASE}/${id}`, 'Unable to update post', {
    method: 'PUT',
    body: payload,
    workspaceId,
  })
}

export function deletePost(id: string): Promise<void> {
  return apiVoid(`${BASE}/${id}`, 'Unable to delete post', { method: 'DELETE' })
}

/**
 * Attaches documents to a post's sources, touching no other field (CON-233).
 *
 * One atomic UPDATE of `used_asset_ids` server-side: ids the post already has
 * keep their position, new ones append in the order given, and two attaches
 * landing at once both survive — which is what the whole-post PUT could not
 * promise, since each carried the set as its caller had read it. Adding an id
 * the post already holds is a no-op.
 *
 * 409 while the post is `scheduled` or `published`: sources are locked content
 * (CON-251), and the endpoint enforces the same lock the PUT does — though a
 * no-op add is let through. Returns the post hydrated, so `used_assets` comes
 * back with it and the sources card can name the new document without fetching.
 */
export function addPostAssets(
  id: string,
  assetIds: string[],
  workspaceId?: string,
): Promise<Post> {
  return apiJson<Post>(
    `${BASE}/${id}/assets`,
    'Unable to add this to the post',
    {
      method: 'POST',
      body: { asset_ids: assetIds },
      workspaceId,
    },
  )
}

/**
 * Detaches one document from a post's sources (CON-233). Removing an id the
 * post does not hold is a no-op, not a 404.
 *
 * This is the *only* way a source comes off a post: `used_asset_ids` is no
 * longer in the PUT payload (see `postToPayload`), so the editor's autosave
 * cannot write the field at all — which is the point. It used to be able to,
 * and a keystroke landing during an attach would clone the pre-attach list into
 * the debounce and put it straight back.
 *
 * 409 while the post is `scheduled` or `published`, exactly as the add half.
 */
export function removePostAsset(id: string, assetId: string): Promise<Post> {
  return apiJson<Post>(
    `${BASE}/${id}/assets/${assetId}`,
    'Unable to remove this from the post',
    { method: 'DELETE' },
  )
}

export type ScheduleResult = {
  post: Post
  // The routed status: the server consults the workspace auto-publish
  // allowlist, so a schedule request can land in
  // `scheduled_for_manual_publishing` even though the user asked to
  // auto-publish.
  status: Extract<PostStatus, 'scheduled' | 'scheduled_for_manual_publishing'>
  auto_publish: boolean
  promoted: boolean
}

/**
 * Schedules a `ready_for_publish` post via the dedicated schedule endpoint
 * (`schedule.Service` in src/post_actions/schedule/schedule.go). Unlike the
 * status-PUT path, the server validates `scheduled_at` here (required, in
 * the future) and routes auto- vs manual-publish via the allowlist — the
 * returned post carries the routed status.
 *
 * `allowPromote` lets a `draft` through too: the server runs the pre-publish
 * checks and promotes it on the way, answering 422 when they fail.
 */
export function schedulePost(
  id: string,
  scheduledAt: string,
  { allowPromote = false }: { allowPromote?: boolean } = {},
): Promise<ScheduleResult> {
  return apiJson<ScheduleResult>(
    `${BASE}/${id}/schedule`,
    'Unable to schedule post',
    {
      method: 'POST',
      body: {
        scheduled_at: scheduledAt,
        ...(allowPromote && { allow_promote: true }),
      },
    },
  )
}

/**
 * Sets a post's own Brand voice and audience (CON-245).
 *
 * A targeted write rather than a field on the whole-post PUT, for the reason
 * every sub-action on this resource exists: the picker holds two ids and has no
 * business restating the body, the schedule and the status to change one of
 * them. It touches only the two columns — no status machine, no publish gate —
 * and answers with the updated post.
 *
 * **Presence-aware, and both halves are independent.** An omitted field leaves
 * the stored ref alone; an explicit `null` clears it. So "reset the voice to
 * whatever the campaign says" is `{ brand_voice_id: null }` and says nothing
 * about the audience, which is exactly how the two controls behave on screen.
 * That is also why `postToPayload` carries neither: an autosave omits them and
 * cannot undo a choice made in the panel beside it.
 */
export function setPostBrand(
  id: string,
  refs: { brand_voice_id?: string | null; brand_audience_id?: string | null },
): Promise<Post> {
  return apiJson<Post>(`${BASE}/${id}/brand`, 'Unable to set the voice', {
    method: 'PUT',
    body: refs,
  })
}

/**
 * Requests cancellation of a Scheduled post. The server enqueues a Zernio
 * cancel job and returns 202 immediately; the post stays in `scheduled`
 * until the worker confirms, then transitions to `target`. Callers should
 * poll/refetch the post to observe the eventual status change.
 */
export function cancelPost(
  id: string,
  target: CancelTarget,
  workspaceId?: string,
): Promise<void> {
  return apiVoid(`${BASE}/${id}/cancel`, 'Unable to unschedule post', {
    method: 'POST',
    body: { target },
    workspaceId,
  })
}

/**
 * The engagement block `verify-external` echoes back for the post it
 * matched (mirrors `models.PostAnalyticsMetrics`). Nothing renders it yet —
 * the first snapshot it comes from is what later analytics reads build on.
 */
export type PostAnalyticsMetrics = {
  impressions: number
  reach: number
  likes: number
  comments: number
  shares: number
  saves: number
  clicks: number
  views: number
  engagement_rate: number
}

/**
 * `found: false` is a 200, not an error: the platform simply has no post at
 * that URL, which is what a typo looks like and what the dialog must be able
 * to show without treating it as a failure.
 */
export type VerifyExternalResponse = {
  found: boolean
  post?: {
    id: string
    publisher_post_id: string
    sync_status: string
  }
  analytics?: PostAnalyticsMetrics
}

/**
 * Confirms a manually-published post from the URL the user pasted, via
 * Zernio's on-demand external sync (CON-153). On a match the *server*
 * completes the publish: it back-fills `publisher_post_id`, sets the status
 * to `published`, writes a first analytics snapshot and emits
 * `post.analytics.updated`. The response carries only the linkage, so
 * callers must refetch the post to see the new status.
 *
 * The account whose token reads the platform is resolved from the post's
 * `social_account_id` (CON-150 rules) — it can't be passed here, so an
 * ambiguous account comes back as a 422 the user resolves in the
 * quick-settings bar, not in the request.
 */
export function verifyExternalPost(
  id: string,
  locator: { url?: string; post_id?: string },
): Promise<VerifyExternalResponse> {
  return apiJson<VerifyExternalResponse>(
    `${BASE}/${id}/verify-external`,
    'Unable to verify the published post',
    { method: 'POST', body: locator },
  )
}

/**
 * One saved snapshot of a post's text (CON-68).
 *
 * `content` only — a version does not carry the title, attachments, platform
 * or schedule, so restoring one changes the words and nothing else.
 *
 * `creator` says who took the snapshot: the assistant saves one before it
 * rewrites, the user saves one by asking, and the server — `system` — keeps a
 * record at the lifecycle moments that matter: marked ready for publish
 * (CON-438), submitted to the publisher and published (CON-251). Those carry
 * the server's note ("Marked ready for publish", …), which the row shows.
 */
export type PostVersion = {
  id: string
  post_id: string
  version_number: number
  content: string
  note: string
  creator: 'user' | 'assistant' | 'system'
  created_at: string
}

/** Every snapshot for the post, oldest first — the server orders it. */
export function listPostVersions(postId: string): Promise<PostVersion[]> {
  return apiJson<PostVersion[] | null>(
    `${BASE}/${postId}/versions`,
    'Unable to load versions',
    // A post with no versions answers `null`, not `[]`.
  ).then((rows) => rows ?? [])
}

/** Snapshots the post's *stored* content — flush pending edits before calling. */
export function createPostVersion(
  postId: string,
  note: string,
): Promise<PostVersion> {
  return apiJson<PostVersion>(
    `${BASE}/${postId}/versions`,
    'Unable to save a version',
    {
      method: 'POST',
      body: { note },
    },
  )
}

/**
 * Discards one snapshot. The post's content is untouched — this removes the
 * ability to go back to it, nothing else.
 *
 * NOTE: the server does not implement this yet. `DELETE /api/posts/:id/
 * versions/:versionId` is the shape the rest of the post routes imply, but
 * `handlers/posts.go` registers only GET and POST on `/versions`, so this
 * currently 404s. Requested on CON-44; the caller is behind the
 * `post-version-delete` flag until it lands.
 */
export function deletePostVersion(
  postId: string,
  versionId: string,
): Promise<void> {
  return apiVoid(
    `${BASE}/${postId}/versions/${versionId}`,
    'Unable to delete the version',
    { method: 'DELETE' },
  )
}

/**
 * Rolls the post's content back to an earlier version.
 *
 * Non-destructive, and worth knowing before writing copy against it: the
 * server copies the target version's content into a *brand-new* version that
 * becomes the latest, so history is never rewritten and the restore is itself
 * reversible. Unsnapshotted edits are saved as a version first, so nothing is
 * lost. Restoring the version that already matches the live content is a no-op.
 *
 * Returns the hydrated post, like `updatePost` — the caller can write it
 * straight into the editor's cache entry.
 */
export function restorePost(
  postId: string,
  versionNumber: number,
): Promise<Post> {
  return apiJson<Post>(
    `${BASE}/${postId}/restore`,
    'Unable to restore the version',
    {
      method: 'POST',
      body: { version_number: versionNumber },
    },
  )
}

/**
 * The post as a whole-resource payload — every field the PUT will otherwise
 * default away.
 *
 * `published_url` is on this list for exactly that reason (CON-165): the
 * handler assigns it from the request unconditionally, so an autosave that
 * left it out would clear the permalink of every published post the moment
 * someone edited it. It is the one field here that is normally the *server's*
 * to write, which is why it needs saying out loud — `publisher_post_id`, its
 * neighbour, is deliberately absent because the API does not take it.
 *
 * `used_asset_ids` is the one field that is absent on purpose, and this is the
 * only place that decides so. The server reads it presence-aware since CON-233
 * — an omitted key leaves the stored set alone, right down to dropping the
 * column from the UPDATE — so the post's sources now have exactly one writer,
 * the membership endpoints. Restating them here would put every autosave back
 * in the race it was in: a keystroke during an attach clones the pre-attach
 * list into the debounce, and its flush undoes the attach. Note the two fields
 * are opposites, not a contradiction — the handler defaults `published_url`
 * away when it is missing and *preserves* `used_asset_ids`, so each is listed
 * or omitted according to what the server does with silence.
 *
 * Two things follow. Attaching and detaching go through `addPostAssets` /
 * `removePostAsset`, never through `changeDoc` alone — an edit to the field
 * that only rides the autosave is now discarded. And a status transition can no
 * longer trip the CON-251 content lock by restating sources it did not mean to
 * change.
 *
 * `createPost` still sends the field (`PostPayload` keeps it optional): a post
 * being created has no stored set to preserve, and duplicating one carries its
 * reading list over.
 *
 * `thread_segments` (CON-284) is in neither camp, because it is no longer a
 * field this client writes at all. R2 made `content` the thread's canonical
 * body and the segments the server's arithmetic over it, so a write carrying
 * them is ignored rather than obeyed. It is absent here for the plainest
 * reason available: sending it would change nothing. That also retires the
 * hazard it used to pose — a **calendar drag**, an unschedule or a
 * convert-to-manual can no longer turn a thread back into a single post by
 * omitting a field they know nothing about, because the body they *do* carry
 * is now the whole of the thread.
 *
 * The first comment and its delay (CON-360) are presence-aware like the
 * sources, but restated rather than omitted: unlike `used_asset_ids` they have
 * no endpoint of their own, so the autosave is their only writer, and the
 * CON-251 lock lets a scheduled post restate the values it already holds.
 *
 * `content_format` (CON-329) is the same arrangement for the same reasons:
 * presence-aware, no endpoint of its own, inside the lock, and restated. *
 * `series_id` (CON-496) is presence-aware too, but omitted: the plan and the
 * compile set it, nothing on the screen changes it, and restating it would let
 * a save built on an older read put back a series since cleared.
 */
export function postToPayload(post: Post): PostPayload {
  return {
    campaign_id: post.campaign_id,
    published_url: post.published_url,
    platform_id: post.platform_id,
    platform_post_type: post.platform_post_type,
    social_account_id: post.social_account_id,
    title: post.title,
    content: post.content,
    media_urls: post.media_urls,
    scheduled_at: post.scheduled_at,
    published_at: post.published_at,
    status: post.status,
    cta_type: post.cta_type,
    cta_url: post.cta_url,
    target_audience_notes: post.target_audience_notes,
    campaign_type_phase_id: post.campaign_type_phase_id,
    first_comment: post.first_comment,
    first_comment_delay_minutes: post.first_comment_delay_minutes,
    content_format: post.content_format,
    // Omitted when the read carried no key (an API older than CON-589), so a
    // save can never clear switches it did not know about.
    ...(post.platform_options !== undefined && {
      platform_options: post.platform_options,
    }),
  }
}
