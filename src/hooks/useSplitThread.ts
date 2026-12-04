import { useCallback, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { postKey } from '@/hooks/usePost'
import { flushPendingSave } from '@/lib/pendingSaves'
import { landSavedPost } from '@/lib/postCache'
import {
  localWriteKey,
  postAttachmentsKey,
  postVersionsKey,
} from '@/lib/queryKeys'
import { refusedThreadCap } from '@/lib/threadSplit'
import { ApiError } from '@/services/api/errors'
import {
  restorePost,
  splitThread,
  type ThreadSplitResult,
} from '@/services/api/posts'
import { toast } from '@/stores/toastStore'
import type { Post } from '@/types/posts'

/**
 * Long enough to read the sentence and reach for Undo. Focus lands on Undo,
 * and the toast holds while it is there, so a keyboard user is not raced.
 */
const UNDO_TOAST_MS = 10_000

/**
 * "Split into a thread" (CON-558): the server's split of this post, and its
 * undo.
 *
 * Saves the editor's pending edit first — the server splits the *stored* body,
 * so a keystroke still in the debounce would be split as it was, then land
 * afterwards and put the single post back. The answer is the whole post, so it
 * goes straight into the editor's cache and the lists, as a restore's does.
 *
 * Undo is one restore of the version the split recorded before it. The toast
 * is the only way to it besides the post's history, and that is enough: the
 * history holds the same version, named "Auto-saved before split into a
 * thread" or the one before it.
 *
 * `refusedMax` is the cap a `thread_too_long` named, for the body it was
 * refused about — the offer turns to the rewrite on it. Any other refusal is
 * toasted.
 */
export function useSplitThread(post: Pick<Post, 'id' | 'content'>) {
  const qc = useQueryClient()
  const { t } = useTranslation()
  const [refused, setRefused] = useState<{ content: string; max: number }>()

  // The local-write key holds back the stream's own `post.thread_split` for
  // this post while the answer lands — a refetch then would fetch the same
  // post and paint it over an edit begun since.
  const land = useCallback(
    async (next: Post) => {
      qc.setQueryData(postKey(next.id), next)
      void qc.invalidateQueries({ queryKey: postVersionsKey(next.id) })
      // Every file is on post 1 now; the media card reads `segment_index`.
      void qc.invalidateQueries({ queryKey: postAttachmentsKey(next.id) })
      await landSavedPost(qc, next)
    },
    [qc],
  )

  const undoMutation = useMutation({
    mutationKey: localWriteKey(postKey(post.id)),
    meta: { errorTitle: t('posts.splitThread.undoFailed') },
    mutationFn: async (versionNumber: number) => {
      await flushPendingSave(post.id)
      return restorePost(post.id, versionNumber)
    },
    onSuccess: async (restored) => {
      await land(restored)
      toast.success(t('posts.splitThread.undone'))
    },
  })
  const { mutate: undo } = undoMutation

  const splitMutation = useMutation({
    mutationKey: localWriteKey(postKey(post.id)),
    // Triaged below: a cap refusal is the offer's to show, not a toast's.
    meta: { errorToast: false },
    mutationFn: async () => {
      await flushPendingSave(post.id)
      return splitThread(post.id)
    },
    onSuccess: async (result: ThreadSplitResult) => {
      await land(result.post)
      const media = result.media_on_first_post
      toast.success(t('posts.splitThread.done', { count: result.posts }), {
        description:
          media > 0
            ? t('posts.splitThread.mediaStays', { count: media })
            : undefined,
        duration: UNDO_TOAST_MS,
        action: {
          label: t('posts.splitThread.undo'),
          onClick: () => undo(result.previous_version_number),
          focus: true,
        },
      })
    },
    onError: (error, _vars) => {
      const max = refusedThreadCap(error)
      if (max !== null) {
        setRefused({ content: post.content, max })
        return
      }
      const code = error instanceof ApiError ? error.code : undefined
      toast.error(
        t(
          code === 'post_changed'
            ? 'posts.splitThread.changed'
            : 'posts.splitThread.failed',
        ),
      )
    },
  })

  const { mutate: run } = splitMutation
  const split = useCallback(() => run(), [run])

  return {
    split,
    splitting: splitMutation.isPending,
    undoing: undoMutation.isPending,
    /** The cap the server refused this very body against, else `null`. */
    refusedMax:
      refused && refused.content === post.content ? refused.max : null,
  }
}
