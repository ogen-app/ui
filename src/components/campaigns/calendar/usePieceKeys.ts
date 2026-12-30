import { useMemo, type RefObject } from 'react'
import type { ListKeysOptions } from '@/hooks/useListKeys'
import { useCalendarPeekStore } from '@/stores/calendarPeekStore'
import type { Post } from '@/types/posts'

/**
 * The calendar's grid, as somewhere focus can always land: the peek gives it
 * focus back when neither its opener nor any row is left on screen
 * (`PiecePeek`). Out of the tab order, and drawn without a ring.
 */
export const CALENDAR_GRID = {
  'data-calendar-grid': '',
  tabIndex: -1,
} as const

/**
 * The calendar's keys for an original and its adaptations (CON-637), on the
 * post under the list's cursor — `useListKeys`' `rowActions`, read off the
 * row's `rowData`:
 *
 * - **Space** peeks at every post of its message; nothing on a post in none.
 * - **`n` / `p`** go to the next and previous post of the same message drawn
 *   on screen, in member order, and stop at the ends. A post folded out of
 *   sight ("N more on this day") is not on screen, so it is passed over.
 * - **`a`** opens "Adapt to other platforms" for its message's original, or
 *   for the post itself when it is in none (CON-639).
 */
export function usePieceKeys(
  posts: readonly Post[],
  grid: RefObject<HTMLElement | null>,
): NonNullable<ListKeysOptions['rowActions']> {
  const open = useCalendarPeekStore((s) => s.open)
  const adapt = useCalendarPeekStore((s) => s.adapt)
  return useMemo(() => {
    const byId = new Map(posts.map((p) => [p.id, p]))
    const step = (row: HTMLElement, by: 1 | -1): HTMLElement | false => {
      const post = byId.get(row.dataset.postRow ?? '')
      const members = post?.piece?.members
      if (!post || !members) return false
      const at = members.findIndex((m) => m.post_id === post.id)
      for (let i = at + by; i >= 0 && i < members.length; i += by) {
        const next = grid.current?.querySelector<HTMLElement>(
          `[data-post-row="${CSS.escape(members[i].post_id)}"]`,
        )
        if (next) return next
      }
      return false
    }
    return {
      'adaptations.peek': (row) => {
        const { pieceId, postRow } = row.dataset
        if (!pieceId || !postRow) return false
        open(pieceId, postRow, true)
      },
      'adaptations.next': (row) => step(row, 1),
      'adaptations.previous': (row) => step(row, -1),
      'adaptations.adapt': (row) => {
        const post = byId.get(row.dataset.postRow ?? '')
        if (!post) return false
        adapt({
          originalPostId: post.piece?.original_post_id ?? post.id,
          campaignId: post.campaign_id,
        })
      },
    }
  }, [posts, grid, open, adapt])
}
