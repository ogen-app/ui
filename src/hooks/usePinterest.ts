import { useCallback } from 'react'
import { useTranslation } from 'react-i18next'
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { ZERNIO_ACCOUNTS_KEY, useZernioAccounts } from '@/hooks/useZernio'
import { invalidatePostLists } from '@/lib/postCache'
import { postAttachmentsKey } from '@/lib/queryKeys'
import { linkProblem } from '@/lib/pinterest'
import { postAdviceKey, refreshPostAdvice } from '@/lib/postAdvice'
import { cropAttachment } from '@/services/api/attachments'
import { fetchPinterestInsights } from '@/services/api/analytics'
import { getLinkPreview } from '@/services/api/linkPreview'
import { getPostAdvice } from '@/services/api/posts'
import {
  createPinterestBoard,
  listPinterestBoards,
  setDefaultPinterestBoard,
  updateZernioAccountSettings,
} from '@/services/api/zernio'
import type {
  BoardPrivacy,
  PinterestBoard,
  PinterestBoards,
  ZernioAccountSettings,
  ZernioAccountsResponse,
} from '@/types/integrations'

/**
 * Pinterest's own calls (CON-591, API in CON-590): an account's boards and its
 * settings, a pin's advice and its crop, a link's preview and the account's
 * numbers.
 */

/** How long a board list is good for: the server refreshes at the same age. */
export const BOARDS_STALE_MS = 15 * 60_000

export const pinterestBoardsKey = (accountId: string) =>
  ['pinterest', 'boards', accountId] as const

/** An account's boards, held for a quarter of an hour. */
export function usePinterestBoards(accountId: string | undefined) {
  return useQuery({
    queryKey: pinterestBoardsKey(accountId ?? ''),
    queryFn: () => listPinterestBoards(accountId as string),
    enabled: !!accountId,
    staleTime: BOARDS_STALE_MS,
    retry: false,
  })
}

/**
 * Asks Zernio for the account's boards again when the list on hand is stale —
 * what opening the picker does, so a board made on Pinterest a minute ago is
 * there to pick. A fresh list is left alone.
 */
export function useRefreshBoards(accountId: string | undefined) {
  const qc = useQueryClient()
  return useCallback(() => {
    if (!accountId) return
    const state = qc.getQueryState(pinterestBoardsKey(accountId))
    if (state?.data && Date.now() - state.dataUpdatedAt < BOARDS_STALE_MS)
      return
    void qc
      .fetchQuery({
        queryKey: pinterestBoardsKey(accountId),
        queryFn: () => listPinterestBoards(accountId, true),
        staleTime: 0,
      })
      .catch(() => {})
  }, [qc, accountId])
}

/** Lands a board in the account's cached list, the default moving with it. */
function landBoard(
  qc: ReturnType<typeof useQueryClient>,
  accountId: string,
  board: PinterestBoard,
) {
  qc.setQueryData<PinterestBoards>(pinterestBoardsKey(accountId), (prev) => {
    const others = (prev?.boards ?? []).filter((b) => b.id !== board.id)
    const boards = board.isDefault
      ? others.map((b) => ({ ...b, isDefault: false }))
      : others
    return {
      accountId,
      defaultBoardId: board.isDefault ? board.id : prev?.defaultBoardId,
      boards: [board, ...boards],
    }
  })
}

/** Makes a board on the account. The form words a refusal next to its field. */
export function useCreateBoard(accountId: string) {
  const qc = useQueryClient()
  return useMutation({
    meta: { errorToast: false },
    mutationFn: (board: {
      name: string
      description?: string
      privacy: BoardPrivacy
    }) => createPinterestBoard(accountId, board),
    onSuccess: (board) => landBoard(qc, accountId, board),
  })
}

/** Makes a board the account's default. */
export function useSetDefaultBoard(accountId: string) {
  const qc = useQueryClient()
  const { t } = useTranslation()
  return useMutation({
    meta: { errorTitle: t('pinterest.boards.defaultFailed') },
    mutationFn: (boardId: string) =>
      setDefaultPinterestBoard(accountId, boardId),
    onSuccess: (board) => landBoard(qc, accountId, board),
  })
}

/**
 * An account's own settings, off the Zernio account list — on by default, as
 * the server has it, while the list is loading or predates them.
 */
export function useAccountSettings(
  accountId: string | undefined,
): ZernioAccountSettings {
  const accounts = useZernioAccounts().data?.accounts
  const settings = accounts?.find((a) => a.id === accountId)?.settings
  return { tagLinks: settings?.tagLinks ?? true }
}

/** Writes an account's settings, drawing the change before the server answers. */
export function useUpdateAccountSettings(accountId: string) {
  const qc = useQueryClient()
  const { t } = useTranslation()
  return useMutation({
    meta: { errorTitle: t('pinterest.settings.saveFailed') },
    mutationFn: (settings: Partial<ZernioAccountSettings>) =>
      updateZernioAccountSettings(accountId, settings),
    onMutate: async (settings) => {
      await qc.cancelQueries({ queryKey: ZERNIO_ACCOUNTS_KEY })
      const previous =
        qc.getQueryData<ZernioAccountsResponse>(ZERNIO_ACCOUNTS_KEY)
      if (previous) {
        qc.setQueryData<ZernioAccountsResponse>(ZERNIO_ACCOUNTS_KEY, {
          ...previous,
          accounts: previous.accounts.map((a) =>
            a.id === accountId
              ? {
                  ...a,
                  settings: {
                    tagLinks: a.settings?.tagLinks ?? true,
                    ...settings,
                  },
                }
              : a,
          ),
        })
      }
      return { previous }
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.previous) qc.setQueryData(ZERNIO_ACCOUNTS_KEY, ctx.previous)
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ZERNIO_ACCOUNTS_KEY }),
  })
}

/**
 * A pin's advice, asked again after every save and every attachment change —
 * keeping the last answer on screen while the next one comes.
 */
export function usePostAdvice(
  postId: string,
  updatedAt: string,
  enabled: boolean,
  /**
   * What the advice reads off the attachments — their ids, sizes and alt
   * text — so a crop or a description written asks again: neither touches
   * the post's own `updated_at`.
   */
  attachmentsKey = '',
) {
  return useQuery({
    queryKey: [...postAdviceKey(postId), updatedAt, attachmentsKey] as const,
    queryFn: () => getPostAdvice(postId),
    enabled,
    placeholderData: keepPreviousData,
    staleTime: 60_000,
  })
}

/**
 * Crops an image to 2:3. The attachment is replaced by a new one, so the list
 * is asked again rather than patched, and the post lists' covers with it.
 */
export function useCropAttachment(postId: string) {
  const qc = useQueryClient()
  return useMutation({
    meta: { errorToast: false },
    mutationFn: ({
      attachmentId,
      rect,
    }: {
      attachmentId: string
      rect: { x: number; y: number; width: number; height: number }
    }) => cropAttachment(postId, attachmentId, rect),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: postAttachmentsKey(postId) })
      void refreshPostAdvice(qc, postId)
      invalidatePostLists(qc)
    },
  })
}

/**
 * What a link's page says about itself, read once per address. Only for a
 * link worth asking about — a web address the server would fetch.
 */
export function useLinkPreview(url: string) {
  const trimmed = url.trim()
  const askable =
    trimmed !== '' &&
    linkProblem(trimmed) !== 'invalid_link' &&
    /^https?:\/\//i.test(trimmed)
  return useQuery({
    queryKey: ['link-preview', trimmed] as const,
    queryFn: () => getLinkPreview(trimmed),
    enabled: askable,
    staleTime: 10 * 60_000,
    retry: false,
  })
}

/** One Pinterest account's numbers for a range of days. */
export function usePinterestInsights(
  accountId: string,
  range: { from?: string; to?: string },
) {
  return useQuery({
    queryKey: ['analytics', 'pinterest', accountId, range.from, range.to],
    queryFn: () => fetchPinterestInsights({ accountId, ...range }),
    enabled: !!accountId,
    staleTime: 10 * 60_000,
  })
}
