import type { PieceSummary } from '@/types/posts'

/**
 * Rules about a post's message (CON-639) that more than one control reads.
 */

/**
 * The member that becomes the original when `leaving` — the original — is
 * unlinked or deleted: the earliest of the rest, as the server picks it.
 * The members come in that order already (dated by date, then the undated by
 * creation), so it is the first one left. `undefined` when `leaving` isn't
 * the original, or when one post would be left, which then is in none.
 */
export function heirOf(piece: PieceSummary, leaving: string) {
  if (leaving !== piece.original_post_id) return undefined
  const rest = piece.members.filter((m) => m.post_id !== leaving)
  return rest.length >= 2 ? rest[0] : undefined
}
