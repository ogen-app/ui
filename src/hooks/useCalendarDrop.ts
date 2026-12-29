import { useCallback, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Post } from '@/types/posts'
import { useUpdatePost } from '@/hooks/usePosts'
import { postToPayload } from '@/services/api/posts'
import { canEditScheduledAt } from '@/lib/postStatusMachine'
import { DEFAULT_HOUR } from '@/lib/postSchedule'
import { isSameDay } from '@/components/campaigns/calendar/date'
import { useCalendarPeekStore } from '@/stores/calendarPeekStore'
import { useCalendarMoveStore } from '@/stores/calendarMoveStore'
import { toast } from '@/stores/toastStore'
import { describeSkipped } from '@/lib/bulkPostEdits'
import { moveQuestionFor, skippedByReason } from '@/lib/pieceMove'

/**
 * Dragging a post onto a day, shared by the week columns and the month cells.
 *
 * The two views draw a day completely differently but mean exactly the same
 * thing by a drop — move this post to that date, keep its time — so the rule
 * lives once. In particular the time-preserving behaviour is load-bearing: a
 * post dragged across the month keeps the hour it was scheduled for, and only
 * a post that never had one gets `DEFAULT_HOUR`.
 *
 * `campaignId` is `null` on the workspace calendar, where a drop means the same
 * thing but the post's campaign is whichever one it already belongs to rather
 * than the one the grid is drawn for — see `useUpdatePost`, which reads it off
 * the payload. Nothing else here changes: a post is dragged by the same handle
 * onto the same kind of lane, and lands on the day it was dropped on.
 *
 * An original with adaptations moves at once like any post, and only once
 * its save has succeeded does the calendar ask whether the rest should move
 * by the same days (CON-638, `calendarMoveStore`). When every dated
 * adaptation's date is locked there is nothing to ask: a toast says so.
 */
export function useCalendarDrop(campaignId: string | null, posts: Post[]) {
  /** Key of the lane the pointer is currently over, for the drop highlight. */
  const [dragOverKey, setDragOverKey] = useState<string | null>(null)
  const { mutate: updatePost } = useUpdatePost(campaignId)
  const setDragging = useCalendarPeekStore((s) => s.setDragging)
  const ask = useCalendarMoveStore((s) => s.ask)
  const { t } = useTranslation()

  const applyDrop = useCallback(
    (post: Post, targetDay: Date) => {
      // The cards already refuse to start these drags; this guards the drop
      // side against stale cards and native link drags.
      if (!canEditScheduledAt(post.status)) return
      const orig = post.scheduled_at ? new Date(post.scheduled_at) : null
      if (orig && isSameDay(orig, targetDay)) return
      const next = new Date(
        targetDay.getFullYear(),
        targetDay.getMonth(),
        targetDay.getDate(),
        orig ? orig.getHours() : DEFAULT_HOUR,
        orig ? orig.getMinutes() : 0,
        orig ? orig.getSeconds() : 0,
      )
      // Read off the row as it was dropped: its summary still has every
      // adaptation's date from before the move.
      const question = moveQuestionFor(post, orig, next)
      updatePost(
        {
          id: post.id,
          payload: { ...postToPayload(post), scheduled_at: next.toISOString() },
        },
        {
          // Never on a refusal: the rollback and its toast are the answer.
          onSuccess: () => {
            if (!question) return
            if (question.plan.moves.length > 0) {
              ask(question)
              return
            }
            toast.info(t('calendar.move.allStay'), {
              description: describeSkipped(
                t,
                skippedByReason(question.plan.stays),
              ),
            })
          },
        },
      )
    },
    [updatePost, ask, t],
  )

  const laneHandlers = useCallback(
    (key: string, targetDay: Date) => ({
      onDragOver: (e: React.DragEvent<HTMLDivElement>) => {
        e.preventDefault()
        e.dataTransfer.dropEffect = 'move'
        if (dragOverKey !== key) setDragOverKey(key)
      },
      onDragLeave: () => {
        setDragOverKey((k) => (k === key ? null : k))
      },
      onDrop: (e: React.DragEvent<HTMLDivElement>) => {
        e.preventDefault()
        const id = e.dataTransfer.getData('text/plain')
        setDragOverKey(null)
        // The dragged line may move lanes and unmount before its own
        // `dragend` — see `useMemberDrag`.
        setDragging(false)
        if (!id) return
        const post = posts.find((p) => p.id === id)
        if (post) applyDrop(post, targetDay)
      },
    }),
    [dragOverKey, posts, applyDrop, setDragging],
  )

  return { dragOverKey, laneHandlers }
}
