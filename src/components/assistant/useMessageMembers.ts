import { useQuery } from '@tanstack/react-query'
import { postKey } from '@/hooks/usePost'
import { getPost } from '@/services/api/posts'
import type { ThreadSubject } from '@/types/assistant'
import type { PieceMember } from '@/types/posts'

/**
 * A post thread's message, by post (CON-642): what names a carry-over's rows,
 * which carry a post id and not always its platform. The editor's copy when
 * the post screen holds it; read for itself otherwise — a thread reopened
 * from the list has no editor behind it — and never refetched over an
 * editor's copy, so an unsaved edit can't be overwritten from here.
 */
export function useMessageMembers(
  subject: ThreadSubject | undefined,
): Map<string, PieceMember> {
  const postId = subject?.kind === 'post' ? subject.postId : ''
  const { data: post } = useQuery({
    queryKey: postKey(postId),
    queryFn: () => getPost(postId),
    enabled: !!postId,
    staleTime: Infinity,
  })
  return new Map((post?.piece?.members ?? []).map((m) => [m.post_id, m]))
}
