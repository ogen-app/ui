import type { DragEvent } from 'react'
import { canEditScheduledAt } from '@/lib/postStatusMachine'
import { useCalendarPeekStore } from '@/stores/calendarPeekStore'
import { useCalendarMoveStore } from '@/stores/calendarMoveStore'
import type { Post } from '@/types/posts'

/**
 * What makes a post draggable onto a day, wherever it is drawn — a card, a
 * folded or slim line, an unscheduled row. Dragging rewrites `scheduled_at`,
 * which is locked while `scheduled` (the Zernio submission owns the time) and
 * once `published`; links are natively draggable, so `dragstart` itself is
 * refused too.
 *
 * It also tells the calendar a drag is under way, which no hover card opens
 * during (CON-637). Cleared on `dragend` and, since a dropped line can unmount
 * before its own `dragend` arrives, by the drop (`useCalendarDrop`).
 *
 * A new drag drops an open move question (CON-638): the question was about
 * the last drop, and ignoring it already means "keep them where they are".
 */
export function useMemberDrag(post: Post) {
  const setDragging = useCalendarPeekStore((s) => s.setDragging)
  const dismissMove = useCalendarMoveStore((s) => s.dismiss)
  const draggable = canEditScheduledAt(post.status)
  return {
    draggable,
    onDragStart: (e: DragEvent) => {
      if (!draggable) {
        e.preventDefault()
        return
      }
      e.dataTransfer.setData('text/plain', post.id)
      e.dataTransfer.effectAllowed = 'move'
      setDragging(true)
      dismissMove()
    },
    onDragEnd: () => setDragging(false),
  }
}
