import * as React from 'react'
import { useTranslation } from 'react-i18next'
import { cva, type VariantProps } from 'class-variance-authority'

import { cn } from '@/lib'
import { localDay } from '@/lib/calendarDay'
import { formatDate } from '@/lib/intl'
import { useLocale } from '@/hooks/useLocale'
import { CalendarDotsIcon } from '@phosphor-icons/react'
import { Calendar } from '@/components/ui/calendar'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

const datePickerTriggerVariants = cva(
  'flex w-full items-center justify-between gap-2 bg-transparent font-medium text-sm ' +
    'transition-[color,border-color,box-shadow] duration-300 outline-none cursor-pointer ' +
    'disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50',
  {
    variants: {
      variant: {
        primary:
          'bg-input-secondary rounded-none border-b-2 border-quaternary px-4 shadow-none data-[state=open]:border-foreground focus-visible:border-foreground aria-invalid:border-destructive',
        default:
          'bg-input rounded-none border-b-1 border-quaternary px-4 shadow-none data-[state=open]:border-foreground focus-visible:border-foreground aria-invalid:border-destructive',
        // The calendar glyph alone, for a date that is already printed beside
        // it — a row's own meta line — so the trigger only has to say "change".
        // The date as an outline button, for a date that is the control's
        // whole meaning — a phase's end — where a glyph alone said "a
        // calendar" and nothing about what it changes.
        button:
          'w-auto justify-start rounded-md border border-quaternary px-2.5 hover:border-foreground data-[state=open]:border-foreground focus-visible:ring-2 focus-visible:ring-ring',
        icon: 'w-auto aspect-square justify-center rounded-md text-tertiary-foreground hover:bg-secondary hover:text-foreground data-[state=open]:bg-secondary focus-visible:ring-2 focus-visible:ring-ring',
      },
      size: {
        sm: 'h-8',
        default: 'h-10',
        lg: 'h-12',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
)

type DatePickerProps = {
  /** A calendar day, `YYYY-MM-DD` with or without a time; never an instant. */
  value: string | null
  onChange: (next: string | null) => void
  placeholder?: string
  disabled?: boolean
  className?: string
  id?: string
  /** Earliest and latest selectable day, as the same strings `value` takes. */
  min?: string
  max?: string
  /** Offer the calendar's Clear. Off where an empty value means nothing. */
  clearable?: boolean
  /** The trigger's name — required in practice by `variant="icon"`, which prints no date. */
  'aria-label'?: string
} & VariantProps<typeof datePickerTriggerVariants>

function toDate(value: string | null): Date | undefined {
  if (!value) return undefined
  const d = localDay(value)
  return isNaN(d.getTime()) ? undefined : d
}

function toISODate(d: Date): string {
  // YYYY-MM-DD in local time
  const year = d.getFullYear()
  const month = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function formatDisplay(d: Date, locale: string): string {
  return formatDate(
    d,
    { year: 'numeric', month: 'short', day: 'numeric' },
    locale,
  )
}

function DatePicker({
  value,
  onChange,
  placeholder,
  disabled,
  className,
  id,
  variant,
  size,
  min,
  max,
  clearable = true,
  'aria-label': ariaLabel,
}: DatePickerProps) {
  const [open, setOpen] = React.useState(false)
  const selected = toDate(value)
  const from = toDate(min ?? null)
  const to = toDate(max ?? null)
  // The trigger's label is a formatted date and nothing else here reads the
  // catalogue, so this is what re-renders it when the language changes.
  const locale = useLocale()
  const { t } = useTranslation()

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger
        id={id}
        disabled={disabled}
        aria-label={ariaLabel}
        className={cn(datePickerTriggerVariants({ variant, size }), className)}
      >
        {variant === 'icon' ? (
          <CalendarDotsIcon className="size-4" aria-hidden />
        ) : (
          <>
            <span
              className={cn(
                'truncate',
                selected ? 'text-foreground' : 'text-tertiary-foreground',
              )}
            >
              {selected
                ? formatDisplay(selected, locale)
                : (placeholder ?? t('common.pickDate'))}
            </span>
            <CalendarDotsIcon className="size-4 text-tertiary-foreground" />
          </>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="p-0">
        <Calendar
          mode="single"
          selected={selected}
          defaultMonth={selected}
          disabled={[
            ...(from ? [{ before: from }] : []),
            ...(to ? [{ after: to }] : []),
          ]}
          onSelect={(d) => {
            onChange(d ? toISODate(d) : null)
            setOpen(false)
          }}
          onClear={
            clearable && selected
              ? () => {
                  onChange(null)
                  setOpen(false)
                }
              : undefined
          }
        />
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export { DatePicker }
