import type { Post } from '@/types/posts'

export type AdaptationStarter = 'adaptAll' | 'everywhere' | 'carryOver'

/**
 * The post thread's starters for a post and its adaptations (CON-642), the
 * ones that apply, in this order:
 *
 * - **adaptAll** — a connected account on one of the campaign's platforms
 *   has no post in the message yet, or the post is in no message at all.
 *   (The assistant offers accounts on other platforms only when named.)
 * - **everywhere** — the post is in a message with a post already out.
 * - **carryOver** — the open post is the original, and an adaptation is
 *   behind it (CON-634's `behind_original`).
 *
 * Read off the open post's `piece` and the catalog's accounts: no request of
 * its own.
 */
export function adaptationStarters({
  post,
  campaignPlatformIds,
  accountsOf,
}: {
  post: Pick<Post, 'id' | 'piece'> | undefined
  /** The campaign's target platforms, by sqid. */
  campaignPlatformIds: readonly string[]
  /** The connected accounts' ids on a platform. */
  accountsOf: (platformId: string) => readonly string[]
}): AdaptationStarter[] {
  if (!post) return []
  const piece = post.piece
  const members = piece?.members ?? []
  const out: AdaptationStarter[] = []
  const uncovered = campaignPlatformIds.some((platformId) =>
    accountsOf(platformId).some(
      (accountId) =>
        !members.some(
          (m) =>
            m.platform_id === platformId && m.social_account_id === accountId,
        ),
    ),
  )
  if (!piece || uncovered) out.push('adaptAll')
  if (piece && members.some((m) => m.status === 'published'))
    out.push('everywhere')
  if (
    piece &&
    piece.original_post_id === post.id &&
    members.some((m) => m.behind_original)
  )
    out.push('carryOver')
  return out
}
