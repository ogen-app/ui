import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { cn, formatTitle } from '@/lib'
import { LIST_ROW } from '@/hooks/useListKeys'
import { INSET_CURSOR } from '@/components/page-primitives/listCards'
import { TickBox } from '@/components/ui/tick-box'
import type { Post } from '@/types/posts'
import { useCalendarSelection } from './calendarSelection'
import { rowData } from './memberRow'

/**
 * The row around a member's link where the calendar ticks (CON-472): the box
 * is the row, and the tick sits beside the link rather than in it — a control
 * inside a link is two targets in one. It shows under the pointer, and on
 * every row once anything is ticked, so a selection is never invisible.
 * Without ticking, the link is returned as it is.
 */
export function TickRow({
  post,
  children,
  className,
  tickClassName,
}: {
  post: Post
  children: ReactElement
  className?: string
  /** Where the box sits on this shape of row. */
  tickClassName: string
}) {
  const { t } = useTranslation()
  const selection = useCalendarSelection()
  if (!selection) return children
  return (
    <div
      {...LIST_ROW}
      {...rowData(post)}
      className={cn(
        'group/row relative w-full shrink-0',
        INSET_CURSOR,
        className,
      )}
    >
      {children}
      <TickBox
        checked={selection.ticked.has(post.id)}
        onCheckedChange={() => selection.toggle(post.id)}
        aria-label={t('postsTable.selectPost', {
          title: formatTitle(post.title, t('posts.editor.untitled')),
        })}
        className={cn(
          'absolute bg-primary',
          tickClassName,
          // Without hover to reveal it, a touch screen shows it from the start.
          selection.ticked.size === 0 &&
            'opacity-0 group-hover/row:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100',
        )}
        // Above a card's own hover lift (`hover:z-10`): sibling order inside
        // one card, not a layer of the app.
        style={{ zIndex: 11 }}
      />
    </div>
  )
}
