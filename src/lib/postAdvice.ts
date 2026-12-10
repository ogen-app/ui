import type { QueryClient } from '@tanstack/react-query'

/** Every advice query of one post, whatever its save and attachments. */
export const postAdviceKey = (postId: string) =>
  ['post', postId, 'advice'] as const

/**
 * Asks a post's advice again once a write it reads has landed — an alt-text
 * save, a crop. A request already in flight is cancelled first: it may have
 * read the attachments before the write committed, and invalidating alone
 * would let the query keep that request's answer rather than send a new one.
 */
export async function refreshPostAdvice(
  qc: QueryClient,
  postId: string,
): Promise<void> {
  await qc.cancelQueries({ queryKey: postAdviceKey(postId) })
  await qc.invalidateQueries({ queryKey: postAdviceKey(postId) })
}
