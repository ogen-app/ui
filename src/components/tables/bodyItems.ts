import type { ReactNode } from 'react'
import type { TableGroup } from './types'

/** A table row as the body needs it: its id, and what it was made from. */
export type BodyRow<TData> = { id: string; original: TData }

/**
 * What a table's body draws, in order: a group's head, one of its rows, an
 * open row's child (CON-640), or the line under an open row's children.
 */
export type BodyItem<TData, R extends BodyRow<TData> = BodyRow<TData>> =
  | { kind: 'group'; group: TableGroup; count: number; folded: boolean }
  | { kind: 'row'; row: R }
  | { kind: 'child'; key: string; data: TData }
  | { kind: 'foot'; key: string; node: ReactNode }

export type BodyItemsOptions<TData> = {
  groupOf?: (row: TData) => TableGroup
  /** The groups folded to their heads. */
  folded: ReadonlySet<string>
  locale: string
  rowIdOf?: (row: TData) => string
  subRowsOf?: (row: TData) => TData[] | undefined
  subRowsFootOf?: (row: TData) => ReactNode
  expanded?: ReadonlySet<string>
  weightOf?: (row: TData) => number
}

/**
 * The body of a `VirtualTable` from its rows in the table's sort. Grouped,
 * each group's head and then its rows; a folded group is its head alone. An
 * open row is followed by its children, in their own order — not sorted, not
 * grouped — and the line under them. A head counts what its rows stand for
 * (`weightOf`), not the rows.
 */
export function bodyItems<TData, R extends BodyRow<TData>>(
  rows: readonly R[],
  {
    groupOf,
    folded,
    locale,
    rowIdOf,
    subRowsOf,
    subRowsFootOf,
    expanded,
    weightOf,
  }: BodyItemsOptions<TData>,
): BodyItem<TData, R>[] {
  const withChildren = (row: R): BodyItem<TData, R>[] => {
    const item: BodyItem<TData, R> = { kind: 'row', row }
    if (!subRowsOf || !rowIdOf || !expanded?.has(row.id)) return [item]
    const out: BodyItem<TData, R>[] = [item]
    for (const child of subRowsOf(row.original) ?? [])
      out.push({
        kind: 'child',
        key: `${row.id}:${rowIdOf(child)}`,
        data: child,
      })
    const foot = subRowsFootOf?.(row.original)
    if (foot) out.push({ kind: 'foot', key: `${row.id}:foot`, node: foot })
    return out
  }
  if (!groupOf) return rows.flatMap(withChildren)
  const groups = new Map<string, { group: TableGroup; rows: R[] }>()
  for (const row of rows) {
    const group = groupOf(row.original)
    const entry = groups.get(group.key) ?? { group, rows: [] }
    entry.rows.push(row)
    groups.set(group.key, entry)
  }
  const out: BodyItem<TData, R>[] = []
  const ordered = [...groups.values()].sort(
    (a, b) =>
      a.group.rank - b.group.rank ||
      a.group.label.localeCompare(b.group.label, locale),
  )
  for (const { group, rows: inGroup } of ordered) {
    const isFolded = folded.has(group.key)
    out.push({
      kind: 'group',
      group,
      // What the rows stand for: a folded row of five posts counts five.
      count: inGroup.reduce(
        (sum, row) => sum + (weightOf?.(row.original) ?? 1),
        0,
      ),
      folded: isFolded,
    })
    if (!isFolded) for (const row of inGroup) out.push(...withChildren(row))
  }
  return out
}

/** A body item's key for the virtualiser: what it is, never where it sits. */
export function bodyItemKey<TData>(item: BodyItem<TData>): string {
  if (item.kind === 'group') return `group:${item.group.key}`
  return item.kind === 'row' ? item.row.id : item.key
}
