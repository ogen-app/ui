import type { KeyboardEvent, ReactNode } from 'react'
import { cn } from '@/lib'

/**
 * One of a few ways to go, as a radio row: the dot, a title and a line under
 * it, and — while it is the one chosen — whatever that choice needs below
 * (`children`). Put the rows in an element with `role="radiogroup"`.
 *
 * The Telegram connect's two ways of naming a chat (CON-592) and the connect
 * modal's "who signs in" (CON-616) both draw it.
 *
 * It behaves as a radio group does: one Tab stop — the chosen row — and the
 * arrow keys move the choice and the focus to the next row or the previous,
 * found through the group the rows sit in, so nothing above has to wire it.
 */
export function ChoiceRow({
  selected,
  onSelect,
  title,
  body,
  disabled = false,
  children,
}: {
  selected: boolean
  onSelect: () => void
  title: string
  /** The line under the title — or, disabled, why it can't be chosen. */
  body: string
  disabled?: boolean
  children?: ReactNode
}) {
  return (
    <div
      className={cn(
        'flex flex-col gap-3 rounded-md border px-4 py-3',
        selected ? 'border-accent bg-secondary' : 'border-border bg-primary',
        disabled && 'opacity-60',
      )}
    >
      <button
        type="button"
        role="radio"
        aria-checked={selected}
        tabIndex={selected ? 0 : -1}
        disabled={disabled}
        onClick={onSelect}
        onKeyDown={move}
        className="flex cursor-pointer items-start gap-3 text-left disabled:cursor-default"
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

/** Arrow keys move the choice to the next or previous radio in the group. */
function move(e: KeyboardEvent<HTMLButtonElement>) {
  const step =
    e.key === 'ArrowDown' || e.key === 'ArrowRight'
      ? 1
      : e.key === 'ArrowUp' || e.key === 'ArrowLeft'
        ? -1
        : 0
  if (step === 0) return
  const group = e.currentTarget.closest('[role="radiogroup"]')
  if (!group) return
  e.preventDefault()
  // A choice that can't be made is passed over.
  const radios = [
    ...group.querySelectorAll<HTMLButtonElement>(
      '[role="radio"]:not(:disabled)',
    ),
  ]
  const next =
    radios[
      (radios.indexOf(e.currentTarget) + step + radios.length) % radios.length
    ]
  next.focus()
  next.click()
}
