import type { ReactNode } from 'react'
import { cn } from '@/lib'

/**
 * One of a few ways to go, as a radio row: the dot, a title and a line under
 * it, and — while it is the one chosen — whatever that choice needs below
 * (`children`). Put the rows in an element with `role="radiogroup"`.
 *
 * The Telegram connect's two ways of naming a chat (CON-592) and the connect
 * modal's "who signs in" (CON-616) both draw it.
 */
export function ChoiceRow({
  selected,
  onSelect,
  title,
  body,
  children,
}: {
  selected: boolean
  onSelect: () => void
  title: string
  body: string
  children?: ReactNode
}) {
  return (
    <div
      className={cn(
        'flex flex-col gap-3 rounded-md border px-4 py-3',
        selected ? 'border-accent bg-secondary' : 'border-border bg-primary',
      )}
    >
      <button
        type="button"
        role="radio"
        aria-checked={selected}
        onClick={onSelect}
        className="flex cursor-pointer items-start gap-3 text-left"
      >
        <span
          aria-hidden
          className={cn(
            'mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full border',
            selected ? 'border-foreground' : 'border-quaternary',
          )}
        >
          {selected && <span className="size-2 rounded-full bg-foreground" />}
        </span>
        <span className="min-w-0">
          <span className="block text-sm font-medium">{title}</span>
          <span className="block text-xs text-tertiary-foreground">{body}</span>
        </span>
      </button>
      {children}
    </div>
  )
}
