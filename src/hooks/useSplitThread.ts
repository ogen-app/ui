import { useCallback, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { postKey, type ServerWrite } from '@/hooks/usePost'
import { landSavedPost } from '@/lib/postCache'
import {
  localWriteKey,
  postAttachmentsKey,
  postVersionsKey,
} from '@/lib/queryKeys'
import { counted } from '@/lib/intl'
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
 * What a split, and its undo, write on the server: the body, the type, the
 * thread made of them and the stamp. An edit made while either is out keeps
 * everything else.
 */
const OWNED = [
  'content',
  'platform_post_type',
  'thread_segments',
  'updated_at',
] as const satisfies readonly (keyof Post)[]

/**
 * "Split into a thread" (CON-558): the server's split of this post, and its
 * undo.
 *
 * Runs through the editor's `serverWrite`: the pending edit is saved first —
 * the server splits the *stored* body — and a save that fails stops it there,
 * since splitting the older body would report success over words the author
 * can still see. While the split is out the autosave holds, and an edit made
 * meanwhile is carried onto the answer, so its PUT cannot write the single
 * post back. `busy` freezes the body and the title too, the two fields the
 * answer replaces in front of the author; a second press while either write
 * is out does nothing.
 *
 * Undo is one restore of the version the split recorded before it. The toast
 * is the only way to it besides the post's history, and that is enough: the
 * history holds the same version, named "Auto-saved before split into a
 * thread" or the one before it.
 *
 * `refusedMax` is the cap a `thread_too_long` named, for the body and platform
 * it was refused about — the offer turns to the rewrite on it. Any other
 * refusal is toasted.
 */
export function useSplitThread({
  post,
  serverWrite,
}: {
  post: Pick<Post, 'id' | 'content' | 'platform_id'>
  /** The editor's own way to run a server write (`usePost`). */
  serverWrite: ServerWrite
}) {
  const qc = useQueryClient()
  const { t } = useTranslation()
  const [refused, setRefused] = useState<{
    platformId: string
    content: string
    max: number
  }>()
  const writeKey = localWriteKey(postKey(post.id))
  // Synchronous, unlike `isPending`: a double press lands in the same tick.
  const writing = () =>
    qc.isMutating({ mutationKey: writeKey, exact: true }) > 0

  // The local-write key holds back the stream's own `post.thread_split` for
  // this post while the answer lands — a refetch then would fetch the same
  // post and paint it over an edit begun since. The editor's entry is
  // `serverWrite`'s to write; this is everything around it.
  const land = useCallback(
    async (next: Post) => {
      void qc.invalidateQueries({ queryKey: postVersionsKey(next.id) })
      // Every file is on post 1 now; the media card reads `segment_index`.
      void qc.invalidateQueries({ queryKey: postAttachmentsKey(next.id) })
      await landSavedPost(qc, next)
    },
    [qc],
  )

  const undoMutation = useMutation({
    mutationKey: writeKey,
    // Triaged below: a failed save has already said so.
    meta: { errorToast: false },
    mutationFn: async (versionNumber: number) => {
      const restored = await serverWrite(
        () => restorePost(post.id, versionNumber),
        (p) => p,
        OWNED,
      )
      if (!restored) throw new SaveFailed()
      return restored
    },
    onSuccess: async (restored) => {
      await land(restored)
      toast.success(t('posts.splitThread.undone'))
    },
    onError: (error) => {
      if (error instanceof SaveFailed) return
      toast.error(t('posts.splitThread.undoFailed'))
    },
  })
  const { mutate: runUndo } = undoMutation
  const undo = useCallback(
    (versionNumber: number) => {
      if (!writing()) runUndo(versionNumber)
    },
    // `writing` reads the client, which is stable.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [runUndo],
  )

  const splitMutation = useMutation({
    mutationKey: writeKey,
    // Triaged below: a cap refusal is the offer's to show, not a toast's, and
    // a failed save has already said so.
    meta: { errorToast: false },
    mutationFn: async () => {
      const result = await serverWrite(
        () => splitThread(post.id),
        (r) => r.post,
        OWNED,
      )
      if (!result) throw new SaveFailed()
      return result
    },
    onSuccess: async (result: ThreadSplitResult) => {
      await land(result.post)
      const media = result.media_on_first_post
      toast.success(t('posts.splitThread.done', counted(result.posts)), {
        description:
          media > 0
            ? t('posts.splitThread.mediaStays', counted(media))
            : undefined,
        duration: UNDO_TOAST_MS,
        action: {
          label: t('posts.splitThread.undo'),
          onClick: () => undo(result.previous_version_number),
          focus: true,
        },
      })
    },
    onError: (error) => {
      if (error instanceof SaveFailed) return
      const max = refusedThreadCap(error)
      if (max !== null) {
        setRefused({ platformId: post.platform_id, content: post.content, max })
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
  const split = useCallback(
    () => {
      if (!writing()) run()
    },
    // `writing` reads the client, which is stable.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [run],
  )

  return {
    split,
    splitting: splitMutation.isPending,
    /** A split or its undo is out: the editor holds edits until it lands. */
    busy: splitMutation.isPending || undoMutation.isPending,
    /** The cap the server refused this very body against, else `null`. */
    refusedMax:
      refused &&
      refused.platformId === post.platform_id &&
      refused.content === post.content
        ? refused.max
        : null,
  }
}

/** The save before a split failed — already toasted by the autosave. */
class SaveFailed extends Error {
  constructor() {
    super('The pending edit could not be saved')
    this.name = 'SaveFailed'
  }
}
