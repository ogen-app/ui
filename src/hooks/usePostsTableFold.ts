import { useCallback, useEffect, useMemo, useRef } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { getSetting, putSetting, userScopedKey } from '@/services/api/settings'
import { useAuthStore } from '@/stores/authStore'
import { toast } from '@/stores/toastStore'
import { awaiting } from '@/lib/fetched'
import { foldPosts } from '@/lib/postFold'
import type { Post } from '@/types/posts'

/** Namespace of the settings key the choice is stored under. */
const NAMESPACE = 'postsTableFold'

/** Flicking the switch on and off is one write, as with the sort. */
const SAVE_DEBOUNCE_MS = 500

export const postsTableFoldKey = (userId: string) =>
  ['settings', NAMESPACE, userId] as const

/**
 * The stored value back into the switch: only `"off"` turns folding off.
 * Nothing stored — every user until they touch the switch — is on, and so is
 * anything this build doesn't recognise.
 */
export function parsePostsFold(raw: string | null): boolean {
  return raw !== 'off'
}

/**
 * Whether the posts lists fold an original and its adaptations into one row
 * (CON-640) — on unless the user turned it off. Stored like the lists' sort
 * (`usePostsTableSort`): account-wide, server-side under
 * `postsTableFold.<userId>`, painted from the cache at once and written after
 * a pause. Both lists read it.
 */
export function usePostsTableFold() {
  const { t } = useTranslation()
  const userId = useAuthStore((s) => s.user?.id ?? '')
  const qc = useQueryClient()
  const queryKey = useMemo(() => postsTableFoldKey(userId), [userId])
  const storageKey = userScopedKey(NAMESPACE, userId)

  const query = useQuery({
    queryKey,
    queryFn: async () => parsePostsFold(await getSetting(storageKey)),
    enabled: !!userId,
    staleTime: Infinity,
    // Folded is a fine answer: fail to it fast rather than hold the table.
    retry: false,
  })
  const folding = query.data ?? true

  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const pending = useRef<{ key: string; value: boolean } | null>(null)

  const flush = useCallback(() => {
    if (timer.current) {
      clearTimeout(timer.current)
      timer.current = null
    }
    const next = pending.current
    pending.current = null
    if (!next) return
    void putSetting(next.key, next.value ? 'on' : 'off').catch(() => {
      toast.error(t('postsTable.fold.saveFailed'))
    })
  }, [t])

  // Leaving the page mid-debounce must not lose the change.
  useEffect(() => flush, [flush])

  const setFolding = useCallback(
    (next: boolean) => {
      void qc.cancelQueries({ queryKey, exact: true })
      qc.setQueryData(queryKey, next)
      if (!userId) return
      pending.current = { key: storageKey, value: next }
      if (timer.current) clearTimeout(timer.current)
      timer.current = setTimeout(flush, SAVE_DEBOUNCE_MS)
    },
    [qc, queryKey, storageKey, userId, flush],
  )

  return {
    folding,
    setFolding,
    /** Until the choice is read: the table waits, so rows never fold under the reader. */
    isPending: awaiting(query),
  }
}

/**
 * What a posts list's line says about folding: whether to offer the switch
 * at all — only where some post has adaptations or is one — how many
 * originals there are for the filter's hint, and how many rows the table
 * draws when that is fewer than its posts.
 */
export function usePostsFoldLine(
  allPosts: readonly Post[] | undefined,
  rows: readonly Post[],
  folding: boolean,
) {
  const offered = useMemo(
    () => (allPosts ?? []).some((p) => p.piece),
    [allPosts],
  )
  const originals = useMemo(
    () => (allPosts ?? []).filter((p) => p.piece?.is_original).length,
    [allPosts],
  )
  const rowCount = useMemo(
    () => (folding ? foldPosts(rows, true).length : rows.length),
    [rows, folding],
  )
  return {
    offered,
    originals,
    /** The table's rows, only when folding folded something. */
    rows: rowCount < rows.length ? rowCount : undefined,
  }
}
