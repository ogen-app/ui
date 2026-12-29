/**
 * Query keys that more than one layer has to name.
 *
 * Most keys live beside the hook that owns them. These don't, because the
 * hook that owns them also imports the write path (`usePosts`), while the
 * assistant store and the event router — which have to invalidate the same
 * key — sit *underneath* that write path. Importing the hook from either of
 * them closes a cycle; importing this file doesn't, because it imports
 * nothing.
 */

/**
 * A post's saved versions.
 *
 * Deliberately not `['post', id, 'versions']`: anything invalidating the
 * editor's entry by prefix would drag the history along with it, and the
 * history only changes when a snapshot is taken, a restore lands, or the
 * assistant saves one — all of which say so explicitly.
 */
export const postVersionsKey = (postId: string) =>
  ['postVersions', postId] as const

/**
 * A post's notes (CON-188).
 *
 * Outside the editor's key for the same reason as the history: a note is not
 * part of the post document, and the autosave invalidates `['post', id]` on
 * every settled edit — nesting would refetch the whole note list on each
 * keystroke burst. The assistant writes notes without touching the body, so
 * the two genuinely move independently.
 */
export const postNotesKey = (postId: string) => ['postNotes', postId] as const

/**
 * A campaign's posts — what the calendar, the list view and the arrow-key
 * neighbours all read.
 *
 * Deliberately a different namespace from the editor's `['post', id]`: the two
 * hold the same rows but answer different questions, and nothing invalidates
 * across the boundary by prefix. Whoever writes a post has to land it in both,
 * which is what `postCache.ts` is for.
 */
export const campaignPostsKey = (campaignId: string) =>
  ['campaigns', campaignId, 'posts'] as const

/**
 * A campaign's posts under a filter (CON-472). Under `campaignPostsKey`, so
 * every post write that invalidates the list refreshes the filtered reads too;
 * the patches `lib/postCache` makes reach the unfiltered list only.
 */
export const filteredCampaignPostsKey = (
  campaignId: string,
  params: Record<string, string>,
) => [...campaignPostsKey(campaignId), 'filtered', params] as const

/**
 * The batched Campaigns-list payload (CON-152). Nests under `['campaigns']`,
 * so anything invalidating the campaigns list refreshes it too; post writes
 * invalidate it explicitly because they touch a sibling key.
 */
export const CAMPAIGN_SUMMARIES_KEY = ['campaigns', 'summaries'] as const

/**
 * Every post in the workspace, hydrated (`GET /api/posts`).
 *
 * Deliberately outside `['campaigns', id, 'posts']`: this is the same rows
 * seen from the other side — a question that spans campaigns rather than one
 * campaign's list — and nothing should invalidate one by touching the other.
 */
export const WORKSPACE_POSTS_KEY = ['posts'] as const

/**
 * The workspace's posts under a filter. Under `WORKSPACE_POSTS_KEY`, so every
 * write that refreshes the workspace's posts refreshes the filtered reads too.
 */
export const filteredWorkspacePostsKey = (params: Record<string, string>) =>
  [...WORKSPACE_POSTS_KEY, 'filtered', params] as const

/**
 * Every post of one message — an original and its adaptations — as the
 * calendar's peek reads them (`GET /api/posts/:id/piece`, CON-637).
 *
 * Under `WORKSPACE_POSTS_KEY` on purpose: every write that refreshes the
 * workspace's posts (`invalidatePostLists`, `invalidateCampaignPosts`, the
 * event router's post lists) refreshes an open peek with no wiring of its
 * own. Which is why the list writes cancel their exact key only — a prefix
 * cancel of `['posts']` would cancel the peek's read mid-flight.
 */
export const pieceKey = (pieceId: string) =>
  [...WORKSPACE_POSTS_KEY, 'piece', pieceId] as const

/**
 * A post's attachments.
 *
 * Unlike the history and the notes, this one nests under the editor's
 * `['post', id]` on purpose: whatever makes the post stale makes its media
 * stale too. It is still its own entry rather than a field of the post, so the
 * autosave's whole-document PUT never races an attachment write, and an event
 * about the media alone can refresh it without refetching the body under the
 * user's cursor (CON-345).
 */
export const postAttachmentsKey = (postId: string) =>
  ['post', postId, 'attachments'] as const

/**
 * The mutation key for a write this tab is applying to a query's data — an
 * optimistic paint, or a run of requests that only makes sense once all of
 * them land.
 *
 * The event stream reads it (`heldByLocalWrite` in `eventRouting`): while such
 * a write is in flight, a broadcast saying the same query is stale is skipped,
 * because a refetch then would fetch a half-applied state and paint it over the
 * user's. Nothing is lost by skipping — a write carrying this key refreshes the
 * query itself when it settles, and that is the contract for using it.
 */
export const localWriteKey = (queryKey: readonly unknown[]) =>
  [...queryKey, 'write'] as const
