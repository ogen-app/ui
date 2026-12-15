import { useCallback, useEffect, useRef } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { postKey, type ServerWrite } from '@/hooks/usePost'
import { postAssessmentKey } from '@/hooks/usePostAssessment'
import { languageName } from '@/lib/languages'
import { registerPendingSave } from '@/lib/pendingSaves'
import { landSavedPost } from '@/lib/postCache'
import { localWriteKey, postVersionsKey } from '@/lib/queryKeys'
import { ApiError } from '@/services/api/errors'
import { keepPostLanguage, translatePost } from '@/services/api/languages'
import { toast } from '@/stores/toastStore'
import type { Post } from '@/types/posts'

/**
 * What a translation writes on the server: the body and its thread, the
 * language and the stamp. An edit made while it is out keeps everything else.
 */
const OWNED = [
  'content',
  'thread_segments',
  'language',
  'updated_at',
] as const satisfies readonly (keyof Post)[]

/**
 * Post quality's two answers to a post in another language than its
 * campaign's (CON-613, board 4 D): translate it into the campaign's language
 * as a new version, or keep the language it is in.
 *
 * Translate runs through the editor's `serverWrite`, like a thread split: the
 * pending edit is saved first — the server translates the *stored* body — and
 * the autosave holds while it is out, so its PUT can't write the old language
 * back over the answer. The local-write key holds the stream's own echo of the
 * same write. Keep touches no field the editor writes, so it only folds the
 * two language fields into the cached post.
 *
 * Refusals are said in the panel's words: the lock a submitted post is under,
 * the workspace's spend cap, a language Ogen doesn't write in.
 */
export function usePostLanguage({
  post,
  serverWrite,
}: {
  post: Pick<Post, 'id' | 'status'>
  /** The editor's own way to run a server write (`usePost`). */
  serverWrite: ServerWrite
}) {
  const qc = useQueryClient()
  const { t, i18n } = useTranslation()
  const writeKey = localWriteKey(postKey(post.id))

  const refused = useCallback(
    (error: unknown, fallback: string) => {
      const status = error instanceof ApiError ? error.status : undefined
      const code = error instanceof ApiError ? error.code : undefined
      if (status === 409) {
        toast.error(
          t(
            post.status === 'published'
              ? 'posts.locked.published'
              : 'posts.locked.scheduled',
          ),
        )
      } else if (code === 'usage_limit_exceeded') {
        toast.error(t('postLanguage.errors.limit'))
      } else if (code === 'unsupported_language') {
        toast.error(t('postLanguage.errors.unsupported'))
      } else {
        toast.error(fallback)
      }
    },
    [post.status, t],
  )

  const translateMutation = useMutation({
    mutationKey: writeKey,
    // Triaged below: a failed save has already said so.
    meta: { errorToast: false },
    mutationFn: async (language: string) => {
      const translated = await serverWrite(
        () => translatePost(post.id, language),
        (p) => p,
        OWNED,
      )
      if (!translated) throw new SaveFailed()
      return translated
    },
    onSuccess: async (translated, language) => {
      void qc.invalidateQueries({ queryKey: postVersionsKey(post.id) })
      void qc.invalidateQueries({ queryKey: postAssessmentKey(post.id) })
      await landSavedPost(qc, translated)
      toast.success(
        t('postLanguage.translated', {
          language: languageName(language, i18n.language) ?? language,
        }),
      )
    },
    onError: (error) => {
      if (error instanceof SaveFailed) return
      refused(error, t('postLanguage.errors.translate'))
    },
  })

  const keepMutation = useMutation({
    meta: { errorToast: false },
    mutationFn: (keep: boolean) => keepPostLanguage(post.id, keep),
    onSuccess: (kept) => {
      qc.setQueryData<Post>(postKey(post.id), (prev) =>
        prev
          ? {
              ...prev,
              language: kept.language,
              language_kept: kept.language_kept,
            }
          : prev,
      )
      void qc.invalidateQueries({ queryKey: postAssessmentKey(post.id) })
    },
    onError: (error) => refused(error, t('postLanguage.errors.keep')),
  })

  // The translation in flight, for the pre-turn barrier: an assistant turn
  // (or a version restore) flushes this post's pending saves before it writes,
  // and a translation landing after it would replace that newer body with the
  // translated one. Awaiting it there makes the turn wait until it settles.
  const inFlight = useRef<Promise<unknown> | null>(null)
  useEffect(
    () =>
      registerPendingSave(post.id, async () => {
        await inFlight.current
      }),
    [post.id],
  )

  const { mutateAsync: runTranslate } = translateMutation
  const { mutate: runKeep } = keepMutation
  return {
    /** Rewrites the post in `language` as a new version. */
    translate: useCallback(
      (language: string) => {
        // Synchronous, unlike `isPending`: a double press lands in one tick.
        const writing = qc.isMutating({
          mutationKey: localWriteKey(postKey(post.id)),
          exact: true,
        })
        if (writing !== 0) return
        // Failures are toasted by the mutation's `onError`; the barrier only
        // needs to know when it settled.
        const running = runTranslate(language).catch(() => undefined)
        inFlight.current = running
        void running.finally(() => {
          if (inFlight.current === running) inFlight.current = null
        })
      },
      [runTranslate, qc, post.id],
    ),
    /** Keeps the post's current language although it isn't the campaign's. */
    keep: useCallback(() => runKeep(true), [runKeep]),
    busy: translateMutation.isPending || keepMutation.isPending,
    translating: translateMutation.isPending,
  }
}

/** The save before a translation failed — already toasted by the autosave. */
class SaveFailed extends Error {
  constructor() {
    super('The pending edit could not be saved')
    this.name = 'SaveFailed'
  }
}
