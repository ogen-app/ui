import type { ReactNode } from 'react'
import { CheckIcon } from '@phosphor-icons/react'
import { cn } from '@/lib'

/**
 * The rows of a searchable listbox in a popover — the board picker, the
 * language picker. A row is a real `<button role="option">`, so the arrow-key
 * handling of the list that holds them can focus it.
 */

/** A quiet label over one group of rows ("Recent", "All languages"). */
export function GroupLabel({ children }: { children: ReactNode }) {
  return (
    <p className="px-2 pt-2 pb-1 text-xs text-tertiary-foreground">
      {children}
    </p>
  )
}

/**
 * One row: an optional mark, a title over an optional sub-line, an optional
 * trailing slot, and a check when it is the selected one.
 */
export function OptionButton({
  selected,
  onPick,
  mark,
  title,
  sub,
  trailing,
}: {
  selected: boolean
  onPick: () => void
  mark?: ReactNode
  title: ReactNode
  sub?: ReactNode
  trailing?: ReactNode
}) {
  return (
    <button
      type="button"
      role="option"
      aria-selected={selected}
      onClick={onPick}
      className={cn(
        'flex w-full cursor-pointer items-center gap-2 rounded-button px-2 py-1.5 text-left outline-none hover:bg-secondary focus-visible:bg-secondary focus-visible:ring-2 focus-visible:ring-ring',
        selected && 'bg-secondary',
      )}
    >
      {mark}
      <span className="flex min-w-0 flex-1 flex-col">
        <span className={cn('truncate', selected && 'font-medium')}>
          {title}
        </span>
        {sub && (
          <span className="truncate text-xs text-tertiary-foreground">
            {sub}
          </span>
        )}
      </span>
      {trailing}
      {selected && <CheckIcon className="size-4 shrink-0" />}
    </button>
  )
}
