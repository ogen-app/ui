import type { QueryClient } from '@tanstack/react-query'
import { postKey } from '@/hooks/usePost'
import { PIECE_ANALYTICS_KEY } from '@/hooks/useMessageAnalytics'
import { cachedListRow, invalidateCampaignPosts } from '@/lib/postCache'
import { getPost } from '@/services/api/posts'
import type { PieceSummary, Post } from '@/types/posts'

/**
 * Keeping every post of a message in step after a write that changed the
 * message itself (CON-639): an adaptation made or linked, an original
 * changed, a post unlinked or deleted, a drift resolved.
 *
 * Its own module rather than `postCache`, because it reaches the editor's
 * `['post', id]` and `usePost` already imports `postCache`.
 */

/**
 * The fields of a post the server owns for its message, which a write about
 * the message changes and the author's edit never does.
 */
const MESSAGE_FIELDS = [
  'piece',
  'behind_original',
  'original_changed_at',
  'adapted_from_version_id',
] as const satisfies readonly (keyof Post)[]

/** `held` with `fresh`'s message fields; nothing else of `fresh` is taken. */
export function withMessageOf(held: Post, fresh: Post): Post {
  const next = { ...held }
  for (const field of MESSAGE_FIELDS)
    Object.assign(next, { [field]: fresh[field] })
  return next
}

/** The ids of every post a message summary names. */
export function memberIdsOf(piece: PieceSummary | null | undefined): string[] {
  return piece?.members.map((m) => m.post_id) ?? []
}

/**
 * Refreshes what a message change touched: the post lists (and the peek
 * under them), and the editor's copy of every member — `memberIds` should
 * name them before *and* after the change, so a post that left drops the
 * others and the others drop it.
 *
 * The open post (`openPostId`) is never refetched whole: its editor may hold
 * an edit not yet saved, which a refetch would throw away. It is re-read and
 * only its message fields are patched in.
 */
export function refreshAdaptations(
  qc: QueryClient,
  {
    campaignId,
    memberIds,
    openPostId,
  }: { campaignId: string; memberIds: readonly string[]; openPostId?: string },
): Promise<void> {
  invalidateCampaignPosts(qc, campaignId)
  // A message's figures name its original and count its members (CON-641).
  void qc.invalidateQueries({ queryKey: PIECE_ANALYTICS_KEY })
  for (const id of new Set(memberIds))
    if (id !== openPostId)
      void qc.invalidateQueries({ queryKey: postKey(id), exact: true })
  if (!openPostId) return Promise.resolve()
  return getPost(openPostId).then(
    (fresh) => {
      qc.setQueryData<Post>(
        postKey(openPostId),
        (held) => held && withMessageOf(held, fresh),
      )
    },
    // A post that is gone, or a read that failed, keeps what it has; the
    // next read of it says the rest.
    () => {},
  )
}

/**
 * The other posts of the messages `postIds` are in, as the cache knows them —
 * read before a delete, while the deleted posts can still say. A post left
 * in a message drops a deleted one from its strip only once re-read.
 */
export function messageMatesOf(
  qc: QueryClient,
  postIds: readonly string[],
): string[] {
  const going = new Set(postIds)
  const mates = new Set<string>()
  for (const id of postIds) {
    const piece =
      qc.getQueryData<Post>(postKey(id))?.piece ?? cachedListRow(qc, id)?.piece
    for (const mate of memberIdsOf(piece)) if (!going.has(mate)) mates.add(mate)
  }
  return [...mates]
}
