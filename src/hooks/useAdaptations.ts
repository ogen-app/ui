import { useCallback } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import type { TFunction } from 'i18next'
import { postKey } from '@/hooks/usePost'
import {
  memberIdsOf,
  refreshAdaptations,
  withMessageOf,
} from '@/lib/adaptationsCache'
import { counted } from '@/lib/intl'
import {
  adaptPost,
  carryOver,
  detachPost,
  keepAsIs,
  linkToPiece,
  makeOriginal,
  NOT_IN_PIECE,
  originalDiff,
  pieceSuggestions,
  postErrorCode,
  type AdaptMode,
  type AdaptSchedule,
  type AdaptTarget,
} from '@/services/api/posts'
import { toast } from '@/stores/toastStore'
import type { PieceSummary, Post } from '@/types/posts'

/**
 * What the post screen does to a message (CON-639): make a post its
 * original, unlink one, link posts written separately, adapt to several
 * accounts, and the drift of an adaptation behind its original — and the
 * reads behind them, each enabled only while its dialog or panel is open.
 *
 * Every mutation words its own refusals (`errorToast: false`): the generic
 * toast can't say that a post left meanwhile, or that the AI spending limit
 * is the reason.
 */

/** Where a write happened: the message, and the post on screen, if any. */
export type AdaptationScope = {
  campaignId: string
  piece: PieceSummary | null | undefined
  /** The post open in the editor, patched rather than refetched. */
  openPostId?: string
}

export const POST_NOT_FOUND = 'post_not_found'
/** 409 of a drift call on a post that is in step after all. */
export const NOT_BEHIND = 'not_behind'

/** A refresh of `scope`'s message, plus whichever posts a write added. */
function useRefresh({ campaignId, piece, openPostId }: AdaptationScope) {
  const qc = useQueryClient()
  return useCallback(
    (also: readonly (string | undefined)[] = []) =>
      refreshAdaptations(qc, {
        campaignId,
        memberIds: [
          ...memberIdsOf(piece),
          ...also.filter((id): id is string => !!id),
        ],
        openPostId,
      }),
    [qc, campaignId, piece, openPostId],
  )
}

/**
 * The common refusals: a post already out of its message is someone else's
 * change, refreshed silently; a post gone is said; anything else is
 * "Couldn't …".
 */
function reportRefusal(
  t: TFunction,
  err: unknown,
  fallback: string,
  refresh: () => void,
): void {
  const code = postErrorCode(err)
  if (code === NOT_IN_PIECE) {
    refresh()
    return
  }
  if (code === POST_NOT_FOUND) {
    toast.error(t('posts.adaptations.errors.gone'))
    refresh()
    return
  }
  toast.error(fallback)
}

/** Makes `id` the message's original. Changes no content; doesn't ask. */
export function useMakeOriginal(scope: AdaptationScope) {
  const { t } = useTranslation()
  const refresh = useRefresh(scope)
  return useMutation({
    meta: { errorToast: false },
    mutationFn: (id: string) => makeOriginal(id),
    onSuccess: (summary, id) => {
      toast.success(t('posts.adaptations.madeOriginal'))
      void refresh([id, ...memberIdsOf(summary)])
    },
    onError: (err) =>
      reportRefusal(
        t,
        err,
        t('posts.adaptations.errors.makeOriginal'),
        () => void refresh(),
      ),
  })
}

/**
 * Takes `id` out of its message (asked first, by the caller). A post
 * already out counts as done. No toast (CON-674): the strip and the section
 * going away on the refresh are the answer.
 */
export function useUnlinkPost(scope: AdaptationScope) {
  const { t } = useTranslation()
  const refresh = useRefresh(scope)
  return useMutation({
    meta: { errorToast: false },
    mutationFn: (id: string) => detachPost(id),
    onSuccess: (_done, id) => void refresh([id]),
    onError: (err, id) =>
      reportRefusal(
        t,
        err,
        t('posts.adaptations.errors.unlink'),
        () => void refresh([id]),
      ),
  })
}

/**
 * Links posts written separately into `postId`'s message — all or nothing.
 * The dialog shows a refusal on the post it names, so nothing is toasted
 * here but the success.
 */
export function useLinkPosts(scope: AdaptationScope, postId: string) {
  const { t } = useTranslation()
  const refresh = useRefresh(scope)
  return useMutation({
    meta: { errorToast: false },
    mutationFn: (ids: string[]) => linkToPiece(postId, ids),
    onSuccess: (summary, ids) => {
      toast.success(t('posts.adaptations.link.done', counted(ids.length)))
      void refresh([postId, ...ids, ...memberIdsOf(summary)])
    },
  })
}

/**
 * Adapts the message's original to several accounts in one request. The
 * dialog shows what failed and why, row by row, while it is open; the counts
 * are toasted here, because the dialog may close while the request runs and
 * a call's own callbacks don't outlive the dialog that made it. `isOpen`
 * says whether the dialog is still there to show a failure.
 */
export function useAdaptPosts(
  scope: AdaptationScope,
  originalId: string,
  isOpen: () => boolean,
) {
  const { t } = useTranslation()
  const qc = useQueryClient()
  const refresh = useRefresh(scope)
  return useMutation({
    meta: { errorToast: false },
    mutationFn: (body: {
      targets: AdaptTarget[]
      mode: AdaptMode
      schedule: AdaptSchedule
    }) => adaptPost(originalId, body),
    onSuccess: (result) => {
      if (result.posts.length > 0) {
        toast.success(
          t('posts.adaptations.dialog.done', counted(result.posts.length)),
        )
        void refresh([originalId, ...result.posts.map((p) => p.id)])
        // The drafts carry the original's idea links.
        void qc.invalidateQueries({ queryKey: ['ideas'] })
      }
      if (result.failed.length > 0 && !isOpen())
        toast.error(t('posts.adaptations.errors.adapt'))
    },
    onError: (err) => {
      if (isOpen()) return
      toast.error(
        postErrorCode(err) === 'usage_limit_exceeded'
          ? t('posts.adaptations.errors.limitAdapt')
          : t('posts.adaptations.errors.adapt'),
      )
    },
  })
}

/**
 * The dates a spread would give `targets`, from a free dry run — the line
 * under "Spread after the original". Copy mode: the dates don't depend on
 * how the text is made, and a rewrite dry run would still be a model call.
 */
export function useAdaptPreview(
  originalId: string,
  targets: readonly AdaptTarget[],
  enabled: boolean,
) {
  return useQuery({
    queryKey: [...postKey(originalId), 'adapt-preview', targets],
    queryFn: () =>
      adaptPost(originalId, {
        targets: [...targets],
        mode: 'copy',
        schedule: 'spread',
        dry_run: true,
      }),
    enabled: enabled && targets.length > 0,
    staleTime: 30_000,
    retry: false,
  })
}

/** Posts of the campaign that look like the same message, for Link. */
export function usePieceSuggestions(postId: string, enabled: boolean) {
  return useQuery({
    queryKey: [...postKey(postId), 'piece-suggestions'],
    queryFn: () => pieceSuggestions(postId),
    enabled,
    staleTime: 30_000,
    retry: false,
  })
}

/** What changed in the original since `postId` was adapted. */
export function useOriginalDiff(postId: string, enabled: boolean) {
  return useQuery({
    queryKey: [...postKey(postId), 'original-diff'],
    queryFn: () => originalDiff(postId),
    enabled,
    staleTime: 30_000,
    retry: false,
  })
}

/**
 * Proposes `postId`'s text with the original's change carried over. Saves
 * nothing: the notice lands it in the editor and reads the refusals, which
 * change what it says.
 */
export function useCarryOver(postId: string) {
  return useMutation({
    meta: { errorToast: false },
    mutationFn: () => carryOver(postId),
  })
}

/**
 * Keeps `postId` as it is: no longer behind. Its answer is the post, whose
 * message fields go straight into the editor's copy.
 */
export function useKeepAsIs(scope: AdaptationScope, postId: string) {
  const { t } = useTranslation()
  const qc = useQueryClient()
  const refresh = useRefresh(scope)
  return useMutation({
    meta: { errorToast: false },
    mutationFn: () => keepAsIs(postId),
    onSuccess: (kept: Post) => {
      qc.setQueryData<Post>(
        postKey(postId),
        (held) => held && withMessageOf(held, kept),
      )
      toast.success(t('posts.adaptations.behind.kept'))
      void refresh([postId])
    },
    onError: (err) => {
      if (postErrorCode(err) === 'published')
        toast.error(t('posts.adaptations.behind.wentOut'))
      else if (postErrorCode(err) !== NOT_BEHIND)
        return reportRefusal(
          t,
          err,
          t('posts.adaptations.errors.keep'),
          () => void refresh([postId]),
        )
      void refresh([postId])
    },
  })
}
