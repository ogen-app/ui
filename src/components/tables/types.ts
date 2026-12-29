import type { ReactNode } from 'react'
import type { SortingState } from '@tanstack/react-table'
import type { ListKeysOptions } from '@/hooks/useListKeys'

// Totals configuration for columns
export type TotalsConfig<T> = {
  type: 'sum' | 'average' | 'count' | 'custom'
  formatter?: (value: number) => string
  customCalculation?: (rows: T[]) => unknown
  showInTotalsRow?: boolean
}

// Base column configuration interface
export type ColumnConfig<T> = {
  id: string
  accessorKey?: keyof T | string
  accessorFn?: (row: T) => unknown
  header: string | (() => ReactNode)
  size?: number
  maxSize?: number
  minSize?: number
  isAutoSize?: boolean
  alignment?: 'left' | 'right' | 'center'
  borderSide?: 'left' | 'right' | 'both'
  cell?: (value: unknown, row: T) => ReactNode
  sortable?: boolean
  sortUndefined?: 'first' | 'last' | false
  /** The first click sorts descending — for a count, where most-first is the question. */
  sortDescFirst?: boolean
  isSticky?: boolean
  stickyPosition?: 'left' | 'right' // NEW: specify which side for sticky
  /**
   * The column holds row controls rather than data — a delete button, a
   * checkbox. Skeleton rows leave it blank, since there is no content coming
   * that a placeholder bar would be standing in for.
   */
  isControl?: boolean
  totals?: TotalsConfig<T>
  cellClassName?: string
}

// Virtual table specific props
export type VirtualTableProps<TData extends Record<string, unknown>> = {
  data: TData[]
  columnConfigs: ColumnConfig<TData>[]
  activeColumns: string[]
  className?: string
  /** Seeds the table's own sorting state. Ignored when `sorting` is supplied. */
  initialSorting?: SortingState
  /**
   * Makes sorting controlled: the table renders this and reports changes
   * through `onSortingChange` instead of keeping its own state. Both must be
   * given together — for a table whose order is persisted somewhere the table
   * itself knows nothing about.
   */
  sorting?: SortingState
  onSortingChange?: (next: SortingState) => void
  estimatedRowHeight?: number
  /**
   * Rows take the height of their content, `estimatedRowHeight` at least, and
   * the virtualiser measures each one as it renders. For rows whose text wraps
   * rather than truncates; every other table keeps the fixed height, which is
   * cheaper and never reflows.
   */
  measureRows?: boolean
  overscan?: number
  showFooter?: boolean
  fillHeight?: boolean
  onEmptyStateAction?: () => void
  /** Drawn instead of the generic empty state, for a table that can say why. */
  emptyState?: ReactNode
  /**
   * Rows haven't arrived yet. The header and its column widths are the real
   * ones, so the table doesn't move when they do; the body simply stays empty
   * until they land. Nothing is drawn in their place — a block of grey bars
   * says there is something there to read, and there isn't yet. The empty
   * state is held back too, since "no rows yet" and "no rows" are different
   * answers.
   */
  loading?: boolean
  /**
   * The rows arrive already sorted — by a server — so the table draws them in
   * that order and the header only reports clicks through `onSortingChange`.
   */
  manualSorting?: boolean
  /** The last rows are on screen: load more, if there are more. */
  onEndReached?: () => void
  /**
   * Extra classes for one row — a ticked row's tint (CON-486). Applied after
   * the row's own fill and hover, so a tint can hold under the pointer.
   */
  rowClassName?: (row: TData) => string | false | undefined
  /**
   * Rows under group heads: the group each row is in. The heads read in
   * `rank` order (then by label), the rows under each in the table's sort,
   * and a head folds its group. Omitted, the rows are one run.
   */
  groupOf?: (row: TData) => TableGroup
  /**
   * The list keys over the rows (CON-582, `useListKeys`): `j` / `k` move, `x`
   * ticks the row's box, Enter opens its `LIST_OPEN` link, Esc clears the
   * selection, and `rowActions` answer more keys on a row (a posts list's
   * → and ←). Omitted, the rows take no keys.
   */
  listKeys?: Pick<ListKeysOptions, 'selected' | 'onClear' | 'rowActions'>
  /**
   * Rows with children (CON-640): a row's stable id, which is also its key
   * in `expanded` — omitted, rows are keyed by position.
   */
  rowIdOf?: (row: TData) => string
  /**
   * What an expanded row opens to: rows drawn under it with the same cells,
   * in the order given — not sorted, not grouped. Each child's id is
   * `rowIdOf(child)`.
   */
  subRowsOf?: (row: TData) => TData[] | undefined
  /** A last, non-interactive line under an expanded row's children. */
  subRowsFootOf?: (row: TData) => ReactNode
  /** The ids of the rows open now (`rowIdOf`). Controlled by the caller. */
  expanded?: ReadonlySet<string>
  /**
   * How many things a row stands for — a group head counts these, not rows.
   * Omitted, each row is one.
   */
  weightOf?: (row: TData) => number
}

/** A row's group, as a table's group head names it. */
export type TableGroup = { key: string; label: string; rank: number }
