import { memo, useCallback, useMemo } from 'react'
import {
  ClockCountdownIcon,
  ClockIcon,
  InfinityIcon,
  TrashIcon,
  WarningIcon,
  type Icon,
  type IconWeight,
} from '@phosphor-icons/react'
import { VirtualTable } from '../VirtualTable'
import type { ColumnConfig } from '../types'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { TickBox } from '@/components/ui/tick-box'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { LIST_OPEN } from '@/hooks/useListKeys'
import { cn } from '@/lib'
import { localDay } from '@/lib/calendarDay'
import { formatDate, formatRelative } from '@/lib/intl'
import {
  FACT_KINDS,
  FACT_SUBJECTS,
  daysBetween,
  expiryDistance,
  factKind,
  factKindCopy,
  factStatus,
  factSubject,
  factSubjectCopy,
  type BrandFact,
  type FactStatus,
} from '@/components/brand/facts'

/**
 * The facts ledger, as a table — the app's table, the one posts and documents
 * are listed in.
 *
 * It was hand-rolled `<table>` markup for exactly as long as it took to put it
 * next to the posts list: same page, same job, two different column headers,
 * two different row heights, two different ideas of what a sorted column looks
 * like. A ledger is a list of records with dates on it, which is what
 * `VirtualTable` is for, so it is one of those now and inherits the sorting,
 * the sticky header and the column sizing rather than reimplementing the first
 * of the three and going without the others.
 *
 * **Sorted by expiry, soonest first.** The other tables in the app open in the
 * order somebody would file things in — newest document, next post out — and
 * this one opens in the order somebody has to *act* in: what is being repeated
 * today and is already wrong, then what goes wrong next. A fact with no expiry
 * sorts last in both directions (`sortUndefined`), because "never goes off" is
 * not an early date, it is the absence of one.
 *
 * The statement is the only cell that opens the row — the same rule the posts
 * table follows with its title, and the reason the delete button at the end of
 * the row can be clicked without a modal appearing over it.
 */

/** One line of type, the app's table row. */
const ROW_HEIGHT = 34

/**
 * The cell fills the box the table gives it and adds the inset — no height of
 * its own, and no hairline: `VirtualTable` already draws `border-b-2` on the
 * wrapper around every custom cell.
 */
const CELL = 'flex h-full items-center px-3'

type FactRow = BrandFact & Record<string, unknown>

function FactsTableComponent({
  facts,
  today,
  showSubject = true,
  onEdit,
  onRemove,
  className,
  onEmptyStateAction,
  selection,
}: {
  facts: BrandFact[]
  /** Ticks for the assistant to read (CON-472); no column without it. */
  selection?: {
    ticked: ReadonlySet<string>
    toggle: (id: string) => void
    toggleAll: () => void
    /** Esc's first job while something is ticked (the list keys). */
    clear?: () => void
  }
  /** `YYYY-MM-DD`, passed in so every row ages against one clock. */
  today: string
  /**
   * Whether the About column is drawn.
   *
   * Off under a tab that has already answered it: a column reading *Problem*
   * on every row of the Problems ledger is a column spent saying where you are
   * standing, and the statement it takes the width from is the reason anybody
   * opened the screen.
   */
  showSubject?: boolean
  onEdit: (id: string) => void
  onRemove: (id: string) => void
  className?: string
  /**
   * Offered when the table is empty *because something narrowed it* — a tab,
   * a search. An empty ledger is not this state and never reaches the table:
   * the page says what the absence costs in its own words, which the shared
   * empty state has no room for.
   */
  onEmptyStateAction?: () => void
}) {
  const data = facts as FactRow[]
  const { t } = useTranslation()
  // Against the rows on screen: the header answers "is everything here
  // ticked?", whatever a tab or a search has hidden.
  const shownTicked = selection
    ? facts.filter((f) => selection.ticked.has(f.id)).length
    : 0

  const columnConfigs = useMemo<ColumnConfig<FactRow>[]>(
    () => [
      ...(selection
        ? [
            {
              id: 'select',
              header: () => (
                <div className="flex h-full items-center justify-center">
                  <TickBox
                    checked={
                      shownTicked === 0
                        ? false
                        : shownTicked === facts.length
                          ? true
                          : 'indeterminate'
                    }
                    onCheckedChange={selection.toggleAll}
                    aria-label={
                      shownTicked === facts.length
                        ? t('brand.selection.clearAll')
                        : t('brand.selection.selectAll')
                    }
                  />
                </div>
              ),
              size: 44,
              minSize: 44,
              sortable: false,
              isControl: true,
              cell: (_value: unknown, row: FactRow) => (
                <div className={cn(CELL, 'justify-center')}>
                  <TickBox
                    checked={selection.ticked.has(row.id)}
                    onCheckedChange={() => selection.toggle(row.id)}
                    aria-label={t('brand.selection.select', {
                      name: row.statement,
                    })}
                  />
                </div>
              ),
            } satisfies ColumnConfig<FactRow>,
          ]
        : []),
      {
        id: 'statement',
        accessorKey: 'statement',
        header: t('brand.factsLedger.table.statement'),
        isAutoSize: true,
        minSize: 190,
        cell: (_value, row) => (
          <button
            // What Enter opens from the row (the list keys).
            {...LIST_OPEN}
            type="button"
            onClick={() => onEdit(row.id)}
            className={cn(CELL, 'w-full text-left')}
          >
            {/* The statement is what the row *is*, so it is the only cell in
                the foreground ink; everything else about a fact qualifies it.
                Truncated rather than wrapped — the whole sentence is one click
                away, and a ledger whose rows are different heights cannot be
                read down a column. */}
            <span
              className={cn(
                'table-text truncate hover:underline',
                !row.statement && 'text-tertiary-foreground',
              )}
            >
              {row.statement || t('brand.factsLedger.table.notWritten')}
            </span>
          </button>
        ),
      },
      {
        id: 'subject',
        header: t('brand.factsLedger.table.about'),
        size: 120,
        minSize: 105,
        // Ordered as `FACT_SUBJECTS` is — us, the problem, the opening — which
        // is the order the three make an argument in, and the only order they
        // have. Alphabetical would be an accident of the words.
        accessorFn: (row) =>
          FACT_SUBJECTS.findIndex((s) => s.id === row.subject),
        cell: (_value, row) => {
          const Subject = factSubject(row.subject).icon
          return (
            <div className={cn(CELL, 'gap-1.5 text-tertiary-foreground')}>
              <Subject className="size-4 shrink-0" aria-hidden />
              <span className="table-text truncate">
                {factSubjectCopy(t, row.subject).label}
              </span>
            </div>
          )
        },
      },
      {
        id: 'kind',
        header: t('brand.factsLedger.table.kind'),
        size: 130,
        minSize: 110,
        // Sorted down the subjectivity ladder rather than alphabetically: the
        // order of `FACT_KINDS` is the only order this column has, and it is
        // the one the column was added to make visible — what is measured, at
        // the top, and what is opinion, at the bottom.
        accessorFn: (row) => FACT_KINDS.findIndex((k) => k.id === row.kind),
        cell: (_value, row) => {
          const Kind = factKind(row.kind).icon
          return (
            <div className={cn(CELL, 'gap-1.5 text-tertiary-foreground')}>
              <Kind className="size-4 shrink-0" aria-hidden />
              <span className="table-text truncate">
                {factKindCopy(t, row.kind).label}
              </span>
            </div>
          )
        },
      },
      {
        id: 'source',
        accessorKey: 'source',
        header: t('brand.factsLedger.table.source'),
        size: 160,
        minSize: 120,
        cell: (_value, row) => (
          <div className={CELL}>
            <span
              className={cn(
                'table-text truncate',
                row.source
                  ? 'text-tertiary-foreground'
                  : 'text-senary-foreground',
              )}
            >
              {row.source || t('brand.factsLedger.table.nobodySaid')}
            </span>
          </div>
        ),
      },
      {
        id: 'added',
        accessorFn: (row) => row.addedAt || undefined,
        sortUndefined: 'last',
        header: t('brand.factsLedger.table.added'),
        size: 105,
        minSize: 95,
        cell: (_value, row) => <Stamp value={row.addedAt} />,
      },
      {
        id: 'checked',
        accessorFn: (row) => row.checkedAt || undefined,
        sortUndefined: 'last',
        header: t('brand.factsLedger.table.checked'),
        size: 110,
        minSize: 95,
        // Not the same column as `Added` with a different label: a figure that
        // went in a year ago and was confirmed last week is worth repeating,
        // and the identical sentence never looked at since is what this
        // section exists to surface. "Never" says which one this is.
        cell: (_value, row) => (
          <Stamp
            value={row.checkedAt}
            unset={t('brand.factsLedger.table.never')}
          />
        ),
      },
      {
        id: 'expires',
        accessorFn: (row) => row.expiresAt || undefined,
        sortUndefined: 'last',
        header: t('brand.factsLedger.table.expires'),
        size: 130,
        minSize: 110,
        cell: (_value, row) => (
          <ExpiryCell
            fact={row}
            today={today}
            status={factStatus(row, today)}
          />
        ),
      },
      {
        id: 'actions',
        header: '',
        size: 56,
        minSize: 50,
        sortable: false,
        isControl: true,
        cell: (_value, row) => (
          <div className={cn(CELL, 'justify-center')}>
            <Button
              variant="ghost"
              size="xsIcon"
              aria-label={
                row.statement
                  ? t('brand.factsLedger.table.remove', {
                      statement: row.statement,
                    })
                  : t('brand.factsLedger.table.removeUnnamed')
              }
              onClick={(e) => {
                e.stopPropagation()
                onRemove(row.id)
              }}
            >
              <TrashIcon className="size-4 text-tertiary-foreground hover:text-destructive" />
            </Button>
          </div>
        ),
      },
    ],
    [today, onEdit, onRemove, selection, shownTicked, facts.length, t],
  )

  // A ticked row is tinted, as a ticked Ideas row is (CON-486).
  const ticked = selection?.ticked
  const rowClassName = useCallback(
    (row: FactRow) => ticked?.has(row.id) && 'bg-accent/5 hover:bg-accent/5',
    [ticked],
  )

  // The table draws only the columns named here, so the tick column has to
  // be named as well as configured.
  const ticking = !!selection
  const activeColumns = useMemo(
    () => [
      ...(ticking ? ['select'] : []),
      ...(showSubject ? COLUMNS : COLUMNS.filter((id) => id !== 'subject')),
    ],
    [showSubject, ticking],
  )

  const tickedCount = selection?.ticked.size ?? 0
  const clearTicks = selection?.clear
  const listKeys = useMemo(
    () => ({ selected: tickedCount, onClear: clearTicks }),
    [tickedCount, clearTicks],
  )

  // No box of its own: the ledger is the page now, so it takes the height the
  // page has left over — the arrangement the posts and documents tables are in,
  // and the caller owns the grid cell that bounds it.
  return (
    <VirtualTable
      data={data}
      columnConfigs={columnConfigs}
      activeColumns={activeColumns}
      initialSorting={DEFAULT_SORT}
      estimatedRowHeight={ROW_HEIGHT}
      overscan={6}
      showFooter={false}
      fillHeight={false}
      className={className}
      onEmptyStateAction={onEmptyStateAction}
      rowClassName={rowClassName}
      listKeys={listKeys}
    />
  )
}

const COLUMNS = [
  'statement',
  'subject',
  'kind',
  'source',
  'added',
  'checked',
  'expires',
  'actions',
]

const DEFAULT_SORT = [{ id: 'expires', desc: false }]

/**
 * `01 Aug 26` — one of a fact's dates, in the active language. A calendar day,
 * not an instant. Day-first is the format the column was asked for, so English
 * is written the British way; the other languages are day-first already.
 */
function factDate(value: string, locale: string): string | null {
  if (!value) return null
  return formatDate(
    localDay(value),
    { day: '2-digit', month: 'short', year: '2-digit' },
    locale === 'en' ? 'en-GB' : locale,
  )
}

/** A date, or what its absence means. */
function Stamp({ value, unset = '—' }: { value: string; unset?: string }) {
  const { i18n } = useTranslation()
  const stamped = factDate(value, i18n.language)
  return (
    <div className={CELL}>
      <span
        className={cn(
          'table-text tabular-nums',
          stamped ? 'text-tertiary-foreground' : 'text-senary-foreground',
        )}
      >
        {stamped ?? unset}
      </span>
    </div>
  )
}

/**
 * What each status looks like — **the colour is on the mark, not on the words.**
 *
 * The three states were told apart by the ink of the text, which put the one
 * loud thing in the column on the one part of it that has to stay readable:
 * red type reads as broken type, and a row of amber sentences in a table of
 * grey ones is a column shouting a sentence nobody needs to read twice. A glyph
 * is the thing that can be scanned down a column at a glance and carries a
 * colour without costing legibility, so the status is the glyph and the
 * duration beside it is ordinary table ink.
 *
 * `current` is deliberately not green. Colour here means *something to do*, and
 * a fact that is fine is not an achievement to announce — a column of green
 * ticks would spend the reader's attention on the rows that do not need it and
 * leave the two that do competing with sixty others.
 */
const EXPIRY_MARK: Record<
  FactStatus,
  { icon: Icon; weight: IconWeight; tone: string }
> = {
  // Filled, and the only filled glyph in the table: a fact being repeated
  // after its date is the one thing on this screen that is wrong right now.
  expired: { icon: WarningIcon, weight: 'fill', tone: 'text-destructive' },
  due: { icon: ClockCountdownIcon, weight: 'regular', tone: 'text-warning' },
  current: {
    icon: ClockIcon,
    weight: 'regular',
    tone: 'text-tertiary-foreground',
  },
}

/**
 * The column the screen is opened to read.
 *
 * **A distance, not a date.** "01 Aug 26" is a subtraction somebody has to do
 * against today before it means anything, and the meaning is the whole point
 * of the column: *in 3 months* and *2 months ago* are read at a glance and
 * *01 Aug 26* is not. See `expiryDistance` for where days give way to months.
 * The date itself is still one hover away, because it is what you check
 * against the source when you go to re-confirm the fact.
 *
 * Three states and only two of them say anything in colour — see
 * `EXPIRY_MARK`. No expiry at all is the fourth answer and a legitimate one: a
 * founding year does not go off, so it is stated rather than left blank, which
 * would read as a field somebody skipped.
 */
function ExpiryCell({
  fact,
  today,
  status,
}: {
  fact: BrandFact
  today: string
  status: FactStatus
}) {
  const { t, i18n } = useTranslation()
  if (!fact.expiresAt)
    return (
      <div className={cn(CELL, 'gap-1.5 text-senary-foreground')}>
        {/* Marked rather than left empty, so the durations below and above it
            start at the same x — a column of text with one unindented row in
            it reads as a rendering fault. */}
        <InfinityIcon className="size-4 shrink-0" aria-hidden />
        <span className="table-text truncate">
          {t('brand.factsLedger.table.noExpiry')}
        </span>
      </div>
    )

  const { icon: Mark, weight, tone } = EXPIRY_MARK[status]
  const { value, unit } = expiryDistance(daysBetween(today, fact.expiresAt))

  return (
    <Tooltip>
      {/* The whole cell is the trigger, not the glyph: the duration is the
          vague half, so hovering the words is what somebody does to find out
          exactly when. `tabIndex` because a fact's date must be reachable
          without a pointer — Radix ties the content to it with
          `aria-describedby`, which is also how the status word gets said out
          loud, the glyph being decoration to a screen reader. */}
      <TooltipTrigger asChild>
        <div className={cn(CELL, 'gap-1.5')} tabIndex={0}>
          <Mark className={cn('size-4 shrink-0', tone)} weight={weight} />
          <span className="table-text truncate text-tertiary-foreground tabular-nums">
            {formatRelative(value, unit)}
          </span>
        </div>
      </TooltipTrigger>
      <TooltipContent>
        {t(
          status === 'expired'
            ? 'brand.factsLedger.table.expiredOn'
            : 'brand.factsLedger.table.expiresOn',
          { date: factDate(fact.expiresAt, i18n.language) },
        )}
      </TooltipContent>
    </Tooltip>
  )
}

export const FactsTable = memo(FactsTableComponent)
