import type { ReactNode } from 'react'
import { CaretRightIcon, WarningCircleIcon } from '@phosphor-icons/react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { cn } from '@/lib'

/**
 * The pieces every row of the post's Settings tab is built from.
 *
 * They live together because what they encode is the tab's own grammar — a
 * label, then a 16px mark, then the value; what an incomplete field looks
 * like; what a trigger reads like — and every control is drawn with the same
 * ones. Split across the controls' files instead, the grammar would only exist
 * as a resemblance. (The folder keeps the name of what the tab was before it
 * was a tab: a two-line bar above the post.)
 */

/**
 * The two columns every section of the Overview is drawn in: the labels, then
 * the values. One grid for all of them, so every value on the tab starts at
 * the same x whichever section it is in.
 */
export function SettingList({
  className,
  children,
}: {
  className?: string
  children: ReactNode
}) {
  return (
    <dl
      className={cn(
        'grid grid-cols-[6.5rem_minmax(0,1fr)] gap-x-4 gap-y-3 text-sm',
        className,
      )}
    >
      {children}
    </dl>
  )
}

/**
 * One row: the label, and beside it the value with its mark. Every value
 * starts with a 16px mark — the platform's logo, the account's picture, an
 * icon, or the warning that something is missing in its place — so the text
 * of every row starts at the same x and the column reads straight down.
 *
 * `note` sits under the value, indented to the value's text: a quiet line by
 * default, or whatever the row needs to say beneath it.
 */
export function SettingRow({
  label,
  help,
  note,
  children,
}: {
  label: string
  help?: ReactNode
  note?: ReactNode
  children: ReactNode
}) {
  return (
    <>
      <dt className="flex h-6 min-w-0 items-center gap-1 self-start text-tertiary-foreground">
        <span className="truncate">{label}</span>
        {help}
      </dt>
      <dd className="flex min-w-0 flex-col gap-0.5">
        <div className="flex min-h-6 min-w-0 items-center gap-1.5">
          {children}
        </div>
        {note && (
          <div className="pl-5.5 text-xs text-tertiary-foreground">{note}</div>
        )}
      </dd>
    </>
  )
}

/**
 * The 16px slot every value starts with. Icons in it are the tertiary grey
 * the labels are, so the marks guide the eye without competing with the
 * values; a platform logo keeps its own colour.
 */
export function Mark({ children }: { children: ReactNode }) {
  return (
    <span className="flex size-4 shrink-0 items-center justify-center text-tertiary-foreground [&_svg]:size-4">
      {children}
    </span>
  )
}

/**
 * A mark and a value side by side, for a value that is text rather than a
 * trigger — the same gap a trigger puts between its own mark and label.
 */
export function Marked({
  mark,
  className,
  children,
}: {
  mark: ReactNode
  className?: string
  children: ReactNode
}) {
  return (
    <span className={cn('flex min-w-0 items-center gap-1.5', className)}>
      <Mark>{mark}</Mark>
      <span className="min-w-0 truncate">{children}</span>
    </span>
  )
}

/**
 * Separator between the bar's inline controls. Without it neighbouring
 * triggers read as one run-on phrase ("Select publish date Add time",
 * "LinkedIn Text post by Ogen").
 */
export function Dot() {
  return (
    <span aria-hidden className="text-tertiary-foreground select-none">
      ·
    </span>
  )
}

/**
 * The orange marker on an incomplete field, carrying the reason on hover.
 * The icon alone says "something is wrong here" but not what or why — the
 * tooltip is where that gets answered.
 *
 * `focusable` is opt-in: these sit inside dropdown triggers in most places,
 * and a focusable span nested in a button is a keyboard trap.
 */
export function WarningHint({
  text,
  focusable,
}: {
  text: string
  focusable?: boolean
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          className="flex shrink-0 items-center"
          tabIndex={focusable ? 0 : undefined}
          role="img"
          aria-label={text}
        >
          <WarningCircleIcon weight="fill" className="size-4 text-warning" />
        </span>
      </TooltipTrigger>
      <TooltipContent side="bottom" className="max-w-[280px]">
        {text}
      </TooltipContent>
    </Tooltip>
  )
}

/**
 * A "nothing to choose here" note inside a menu. Styled like the settings
 * panel's own selects: quieter than a disabled row, and not selectable, so
 * it can't be mistaken for an option.
 */
export function InfoRow({ children }: { children: ReactNode }) {
  return (
    <div className="px-2 py-1.5 text-xs text-tertiary-foreground">
      {children}
    </div>
  )
}

export function QuickBarTrigger({
  label,
  disabled,
  children,
}: {
  label: string
  disabled?: boolean
  children: ReactNode
}) {
  return (
    <DropdownMenuTrigger asChild>
      <Button
        variant="ghost"
        size="excluded"
        disabled={disabled}
        aria-label={label}
        className="gap-1.5 text-sm font-normal text-primary-foreground shrink-0"
      >
        {children}
      </Button>
    </DropdownMenuTrigger>
  )
}

/**
 * One line of the Overview that opens the tab with the rest of it: the whole line is the button,
 * with a caret at its end saying it goes somewhere.
 */
export function SummaryLine({
  onOpen,
  label,
  children,
}: {
  onOpen: () => void
  /** The tab it opens, for the accessible name. */
  label: string
  children: ReactNode
}) {
  const { t } = useTranslation()
  return (
    <button
      type="button"
      onClick={onOpen}
      title={t('posts.editor.overview.open', { tab: label })}
      // `min-w-0`: a flex item won't shrink below its content without it, so
      // a long value pushed the caret out and the tab scrolled sideways
      // instead of the value truncating.
      className="group -mx-1.5 flex min-h-6 min-w-0 items-center gap-1.5 rounded-button px-1.5 py-0.5 text-left outline-none hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
    >
      {children}
      <CaretRightIcon className="ml-auto size-3.5 shrink-0 text-tertiary-foreground group-hover:text-foreground" />
    </button>
  )
}
