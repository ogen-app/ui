import type { KeyboardEvent, MouseEvent, ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { cn } from '@/lib'
import { formatNumber } from '@/lib/intl'

/**
 * One post of a thread on the preview card, numbered and linked to the editor
 * (CON-557's P1).
 *
 * The "1/3" is Ogen's, not the network's — small and in the app's own type,
 * in a corner the card leaves empty — so the card still looks like the post.
 * The post the editor's caret is in is tinted, and pressing a post puts the
 * caret in it: the two views of the thread point at each other.
 */
export function SequenceRow({
  index,
  total,
  current,
  onSelect,
  children,
}: {
  index: number
  total: number
  /** The editor's caret is in this post. */
  current: boolean
  /** Puts the editor's caret in this post; absent when there is no editor to. */
  onSelect?: (index: number) => void
  children: ReactNode
}) {
  const { t } = useTranslation()
  const numbers = { n: formatNumber(index + 1), total: formatNumber(total) }
  const marker = (
    <span
      aria-hidden
      className="pointer-events-none absolute right-3 bottom-3 text-xs text-tertiary-foreground tabular-nums"
    >
      {t('posts.sequence.preview.position', numbers)}
    </span>
  )
  const tint = current && 'bg-accent/5'

  if (!onSelect) {
    return (
      <div className={cn('relative', tint)}>
        {children}
        {marker}
      </div>
    )
  }
  const select = () => onSelect(index)
  // A post can hold controls of its own — a Threads carousel's arrows and
  // dots. Their keys and clicks are theirs: only a press on the post itself
  // goes to the editor.
  const fromChildControl = (e: KeyboardEvent | MouseEvent) =>
    e.target !== e.currentTarget &&
    (e.target as HTMLElement).closest(
      'button, a, input, select, textarea, [role="button"]',
    ) !== e.currentTarget
  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={t('posts.sequence.preview.select', numbers)}
      aria-current={current || undefined}
      onClick={(e) => {
        if (!fromChildControl(e)) select()
      }}
      onKeyDown={(e: KeyboardEvent) => {
        if (fromChildControl(e)) return
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          select()
        }
      }}
      className={cn(
        'relative cursor-pointer outline-none focus-visible:inset-ring-2 focus-visible:inset-ring-ring',
        tint,
      )}
    >
      {children}
      {marker}
    </div>
  )
}
