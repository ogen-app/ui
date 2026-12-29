import type { QueryClient } from '@tanstack/react-query'
import {
  CAMPAIGN_SUMMARIES_KEY,
  campaignPostsKey,
  pieceKey,
  WORKSPACE_POSTS_KEY,
} from '@/lib/queryKeys'
import type { Post } from '@/types/posts'

/**
 * Keeping the post lists in step with whoever just wrote a post.
 *
 * A post is cached twice under two namespaces that never invalidate each other:
 * the editor's `['post', id]` and the campaign's `['campaigns', id, 'posts']`
 * that the calendar, the list view and the arrow-key neighbours read. Any write
 * that lands in only one of them leaves the other showing the old row — and
 * with a 30-second `staleTime`, "the other" is exactly what the user sees when
 * they retitle a post and press Back.
 *
 * Lives in `lib/` rather than beside `usePosts`, because the two places that
 * most need it — the editor hook and the assistant store — sit on the wrong
 * side of that hook's imports to reach it (same reason as `queryKeys.ts`).
 */

/**
 * A saved post, carrying the sources the client already holds rather than the
 * ones its own response came back with.
 *
 * The whole-post `PUT` stopped sending `used_asset_ids` with CON-233 — the
 * membership endpoints own the field — so a save's response says nothing about
 * it beyond what the row happened to hold when the server read it. Attach a
 * document while a save is in flight and the two land in either order; without
 * this, the later response quietly takes the document back off the list, and
 * the post looks like it refused an attach that in fact succeeded.
 *
 * `held` is whatever the cache has — the optimistic paint, or the membership
 * endpoint's own hydrated answer, both of which are newer evidence than a reply
 * to a request that never mentioned the field. With nothing cached there is
 * nothing better, and the response stands.
 */
export function withHeldSources(saved: Post, held: Post | undefined): Post {
  if (!held) return saved
  return {
    ...saved,
    used_asset_ids: held.used_asset_ids,
    used_assets: held.used_assets,
  }
}

/**
 * Marks the campaign's posts stale, plus the roll-up that is computed from
 * them. For writes whose result we don't hold — a delete, a create, an
 * assistant turn that rewrote the post server-side. If you *do* hold the saved
 * post, `landSavedPost` is cheaper and doesn't flash the old row first.
 */
export function invalidateCampaignPosts(
  qc: QueryClient,
  campaignId: string,
): void {
  qc.invalidateQueries({ queryKey: campaignPostsKey(campaignId) })
  qc.invalidateQueries({ queryKey: CAMPAIGN_SUMMARIES_KEY })
  // The workspace-wide list holds the same rows under its own root
  // (`useAssetUsage`, auto-publish), so a campaign invalidation never reaches
  // it by prefix — it has to be named.
  qc.invalidateQueries({ queryKey: WORKSPACE_POSTS_KEY })
}

/**
 * Marks every post list stale — each campaign's and the workspace's — for a
 * write that changes what a row carries but knows only the post's id. An
 * attachment write is the case: it answers with the attachment, not the post,
 * and moves the row's server-derived `cover_url` (CON-247). The summaries are
 * left alone; they carry no cover.
 */
export function invalidatePostLists(qc: QueryClient): void {
  qc.invalidateQueries({
    predicate: (query) =>
      query.queryKey[0] === 'campaigns' && query.queryKey[2] === 'posts',
  })
  qc.invalidateQueries({ queryKey: WORKSPACE_POSTS_KEY })
}

/**
 * The campaign list's copy of a post, for opening the editor on it without a
 * fetch first.
 *
 * The same identity `landSavedPost` relies on, read the other way round: the
 * list's rows come from the endpoint that hydrates `GET /posts/:id`, and every
 * editor write lands in both namespaces — so a row this finds *is* what the
 * detail fetch would return. Seeding from it is what makes stepping to a
 * neighbouring post instant instead of unmounting the editor onto a loader.
 *
 * `dataUpdatedAt` travels with the row so Query can judge the seed's age
 * itself: a list fetched moments ago opens the post with no request at all, an
 * older one paints immediately and refetches behind it.
 *
 * Searched across every campaign rather than taking an id, because the editor
 * hook has only the post's. There is one such list cached in practice — the one
 * the calendar, the table and the arrow keys share.
 */
export function cachedPostFromList(
  qc: QueryClient,
  postId: string,
): { post: Post; updatedAt: number } | undefined {
  for (const query of qc.getQueryCache().findAll({ queryKey: ['campaigns'] })) {
    // Prefix matching also lands on the campaigns list and on the summaries
    // roll-up, neither of which holds `Post` rows.
    const key = query.queryKey
    if (key.length !== 3 || key[2] !== 'posts') continue
    const post = (query.state.data as Post[] | undefined)?.find(
      (p) => p.id === postId,
    )
    if (post) return { post, updatedAt: query.state.dataUpdatedAt }
  }
  return undefined
}

/**
 * A post's row in any post list the cache holds — a campaign's or the
 * workspace's, filtered or not — for drawing it before its own read answers:
 * the calendar's peek, which opens on a message whose posts the calendar
 * already holds (CON-637).
 */
export function cachedListRow(
  qc: QueryClient,
  postId: string,
): Post | undefined {
  for (const query of qc.getQueryCache().getAll()) {
    const key = query.queryKey
    const isList =
      (key[0] === 'campaigns' && key[2] === 'posts') ||
      (key[0] === 'posts' && key[1] !== 'piece')
    if (!isList || !Array.isArray(query.state.data)) continue
    const post = (query.state.data as Post[]).find((p) => p.id === postId)
    if (post) return post
  }
  return undefined
}

/**
 * A post somebody just wrote, into every list that shows it.
 */
export async function landSavedPost(
  qc: QueryClient,
  post: Post,
): Promise<void> {
  const keys = [campaignPostsKey(post.campaign_id), WORKSPACE_POSTS_KEY]
  // A list on its very first fetch has nothing to patch, and cancelling leaves
  // it with no data and no request, so it is started again below.
  const firstFetches = keys.flatMap((queryKey) =>
    qc.getQueryCache().findAll({
      queryKey,
      exact: true,
      fetchStatus: 'fetching',
      predicate: (query) => query.state.data === undefined,
    }),
  )
  // A list refetch already in flight — a teammate's broadcast invalidating
  // the key just before this save landed — was dispatched before the write
  // committed, so its response can resolve *after* this patch and put the
  // old row back for the full staleTime. Cancel it; the query stays marked
  // stale and refetches on the next mount or focus with the fresh row.
  // *Awaited*, because cancellation reverts the query to its pre-fetch state
  // as it settles — patching before that revert lands would have the revert
  // erase the patch. *Exact*, because only these keys are patched: the
  // filtered reads and an open peek (`pieceKey`) sit under them by prefix,
  // and cancelling those would only throw their answers away.
  await Promise.all(
    keys.map((queryKey) => qc.cancelQueries({ queryKey, exact: true })),
  )
  patchLists(qc, post, { fresh: true })
  for (const { queryKey } of firstFetches) {
    void qc.refetchQueries({ queryKey, exact: true, type: 'active' })
  }
}

/**
 * A post read from the server, not written here: the editor's own load, and
 * the status a worker moved. The lists take it the same way, except that one
 * still on its first fetch is left to finish. That request went out alongside
 * this read, so its answer is no older.
 *
 * `readAt` is when the post was read (its query's `dataUpdatedAt`). The
 * editor lands its cached copy on mount as well as a worker's fresh answer,
 * so the message summary it carries travels only to a list read before it —
 * a cached copy older than a sibling's save since must not put an old count
 * back (CON-637). Without one, only the post's own row is patched.
 */
export async function landPolledPost(
  qc: QueryClient,
  post: Post,
  readAt?: number,
): Promise<void> {
  const keys = [campaignPostsKey(post.campaign_id), WORKSPACE_POSTS_KEY]
  await Promise.all(
    keys.map((queryKey) =>
      qc.cancelQueries({
        queryKey,
        exact: true,
        predicate: (query) => query.state.data !== undefined,
      }),
    ),
  )
  patchLists(qc, post, { fresh: readAt ?? false })
}

/**
 * The post into both lists. Its message summary travels to the other rows of
 * the message — and makes an open peek stale — only where it is newer than
 * what they hold (CON-637): always for a write's own answer (`fresh: true`),
 * for a read only where the cached copy was read before it (`fresh` is when
 * it was read), never when that is unknown (`false`).
 */
function patchLists(
  qc: QueryClient,
  post: Post,
  { fresh }: { fresh: boolean | number },
): void {
  const newerThan = (key: readonly unknown[]) =>
    fresh === true ||
    (typeof fresh === 'number' &&
      fresh > (qc.getQueryState(key)?.dataUpdatedAt ?? Infinity))
  // The workspace-wide list sits outside the `['campaigns']` namespace and
  // would otherwise keep serving the old `used_asset_ids` to `useAssetUsage`
  // for its staleTime.
  for (const key of [campaignPostsKey(post.campaign_id), WORKSPACE_POSTS_KEY]) {
    const siblings = newerThan(key)
    qc.setQueryData<Post[]>(key, (prev) =>
      prev?.map((p) =>
        p.id === post.id ? post : siblings ? withPieceOf(p, post) : p,
      ),
    )
  }
  // The peek's copy of the message holds every post whole — this one's old
  // status and date included — so it is read again rather than patched.
  if (post.piece && newerThan(pieceKey(post.piece.id))) {
    void qc.invalidateQueries({ queryKey: pieceKey(post.piece.id) })
  }
  qc.invalidateQueries({ queryKey: CAMPAIGN_SUMMARIES_KEY })
}

/**
 * `row` carrying `saved`'s message summary when the two are in the same one
 * (CON-637). The summary is the whole message's — its `ready` count, each
 * member's status and date — so a save that patched only its own row would
 * leave the card that draws the message reading the old count until the next
 * refetch. `is_original` is the one field that is the row's own, so it is
 * worked out again for the row.
 */
export function withPieceOf(row: Post, saved: Post): Post {
  const piece = saved.piece
  if (!piece || row.piece?.id !== piece.id) return row
  return {
    ...row,
    piece: { ...piece, is_original: piece.original_post_id === row.id },
  }
}
