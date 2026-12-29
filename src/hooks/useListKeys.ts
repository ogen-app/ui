import { useEffect, useRef, type RefObject } from 'react'
import { useShortcutHandlers } from '@/hooks/useShortcuts'
import { findScrollParent } from '@/lib/scrollParent'

/**
 * A row the list's keys move through. Spread on the row's own element; the row
 * styles its cursor with `focus-visible` (`CARD_CURSOR` on a card).
 */
export const LIST_ROW = { 'data-list-row': '', tabIndex: -1 } as const

/** A row that is a link already: focusable and in the tab order as it is. */
export const LIST_ROW_LINK = { 'data-list-row': '' } as const

/**
 * Marks what Enter opens inside a row — its link, when the row itself has no
 * click of its own (a table row). Without one, Enter clicks the row.
 */
export const LIST_OPEN = { 'data-list-open': '' } as const

/** Marks the row's box, when it has more than one checkbox. */
export const LIST_SELECT = { 'data-list-select': '' } as const

/**
 * Where a row that scrolls up into view stops: under the page header (57px,
 * `BAND_TOP`) and a pinned band or list head. A row's `scroll-mt-32` says the
 * same in CSS; this is for finding the first row in view.
 */
const PINNED = 96

/** What a row action answers: a row to move to, or `false` to pass the key on. */
type RowAction = (row: HTMLElement) => HTMLElement | false | void

export type ListKeysOptions = {
  /** How many are ticked: Esc clears them first. */
  selected?: number
  onClear?: () => void
  /** How far down the scroller rows start: what pins over them. */
  pinned?: number
  /**
   * Whether `x` ticks. Off where a row's box means something other than
   * choosing it — a task's box finishes the task.
   */
  selectable?: boolean
  /**
   * Brings the list's real first or last row into the DOM, for a list that
   * renders only what is on screen (a virtual table): Home and End go to the
   * ends of the list, not of what happens to be mounted.
   */
  reach?: (last: boolean) => void
  /**
   * More shortcuts that act on the row Enter would — focused, or hovered with
   * nothing focused — such as a calendar's peek (CON-637). A row answered is
   * moved to, as `j` moves; `false` leaves the key unclaimed.
   */
  rowActions?: Record<string, RowAction>
  enabled?: boolean
}

const NO_ROW_ACTIONS: NonNullable<ListKeysOptions['rowActions']> = {}

function rowsIn(root: HTMLElement | null): HTMLElement[] {
  if (!root) return []
  return Array.from(
    root.querySelectorAll<HTMLElement>('[data-list-row]'),
  ).filter((row) =>
    // A folded group's or a closed panel's rows are not where the keys go.
    typeof row.checkVisibility === 'function' ? row.checkVisibility() : true,
  )
}

function boxOf(row: HTMLElement): HTMLElement | null {
  const marked = row.querySelector<HTMLElement>('[data-list-select]')
  if (marked) return marked
  return row.querySelector<HTMLElement>('[role=checkbox],input[type=checkbox]')
}

function isTicked(row: HTMLElement): boolean {
  const box = boxOf(row)
  if (!box) return false
  if (box instanceof HTMLInputElement) return box.checked
  return box.getAttribute('aria-checked') === 'true'
}

/**
 * Presses the row's box the way a pointer would — Shift included — so the
 * keys tick through the list's own handler and its range rule, never beside
 * them.
 */
function pressBox(row: HTMLElement, shift: boolean): boolean {
  const box = boxOf(row)
  if (!box) return false
  box.dispatchEvent(
    new MouseEvent('click', {
      bubbles: true,
      cancelable: true,
      shiftKey: shift,
    }),
  )
  return true
}

function show(row: HTMLElement) {
  row.focus({ preventScroll: true })
  row.scrollIntoView({ block: 'nearest' })
}

/**
 * The list keys (CON-582) for the rows under `ref`: `j` / `↓` and `k` / `↑`
 * move a cursor, `x` ticks the row under it and `⇧x` ticks up to it, `⇧j` /
 * `⇧k` tick as they move, Enter opens, Esc clears the selection and then the
 * cursor, Home and End go to the ends.
 *
 * **The cursor is focus.** A row is `LIST_ROW` — focusable, out of the tab
 * order — and a move focuses it, so a screen reader reads it and
 * `focus-visible` draws it. It is separate from the selection: moving does not
 * tick, and ticking does not move.
 *
 * **The keys press what the pointer presses.** `x` clicks the row's box and
 * Enter clicks its `LIST_OPEN` element or the row, so every list keeps its own
 * handlers, its range rule and its pages: a paged list's foot loads the next
 * page when the cursor scrolls it into view, as scrolling does.
 *
 * **The pointer shares the cursor.** A row the pointer last moved over is
 * where the next key starts, without taking focus from anything — and only
 * once the pointer has actually moved, so one resting over the list does not
 * fight the keys.
 *
 * The rows are read from the DOM at each keypress, in document order, so a
 * virtual table's rendered rows, folded groups and a refetch all just work.
 */
export function useListKeys(
  ref: RefObject<HTMLElement | null>,
  {
    selected = 0,
    onClear,
    pinned = PINNED,
    selectable = true,
    reach,
    rowActions = NO_ROW_ACTIONS,
    enabled = true,
  }: ListKeysOptions = {},
): void {
  const hovered = useRef<HTMLElement | null>(null)
  /** Whether the pointer moved since the keys last did. */
  const pointerLast = useRef(false)

  // On the document rather than the list, so a list that mounts after its
  // page — behind a loader — is heard all the same.
  useEffect(() => {
    if (!enabled) return
    let x = -1
    let y = -1
    const onMove = (event: PointerEvent) => {
      // Some browsers send a move when the page scrolls under a still pointer.
      if (event.clientX === x && event.clientY === y) return
      x = event.clientX
      y = event.clientY
      const root = ref.current
      const row =
        event.target instanceof Element
          ? event.target.closest<HTMLElement>('[data-list-row]')
          : null
      hovered.current = row && root?.contains(row) ? row : null
      if (hovered.current) pointerLast.current = true
    }
    document.addEventListener('pointermove', onMove)
    return () => document.removeEventListener('pointermove', onMove)
  }, [ref, enabled])

  /** The row the next key acts on: hovered last, or focused, or none. */
  const current = (rows: HTMLElement[]): HTMLElement | null => {
    const active = document.activeElement
    const focused = rows.find((r) => r === active || r.contains(active))
    const pointed =
      hovered.current && rows.includes(hovered.current) ? hovered.current : null
    return (pointerLast.current ? pointed : null) ?? focused ?? pointed
  }

  const firstInView = (rows: HTMLElement[]): HTMLElement | undefined => {
    const root = ref.current
    // The rows' own scroller: the root itself (a virtual table's viewport) or
    // the nearest one above it (a page that scrolls its list).
    const scroller =
      root && /auto|scroll/.test(getComputedStyle(root).overflowY)
        ? root
        : findScrollParent(root)
    const top = (scroller?.getBoundingClientRect().top ?? 0) + pinned
    return rows.find((r) => r.getBoundingClientRect().bottom > top) ?? rows[0]
  }

  const move = (step: number): HTMLElement | null => {
    const rows = rowsIn(ref.current)
    if (rows.length === 0) return null
    const from = current(rows)
    const to = from
      ? rows[Math.min(rows.length - 1, Math.max(0, rows.indexOf(from) + step))]
      : firstInView(rows)
    if (!to) return null
    pointerLast.current = false
    show(to)
    return to
  }

  const extend = (step: number) => {
    const rows = rowsIn(ref.current)
    const from = current(rows)
    if (from && !isTicked(from)) pressBox(from, false)
    const to = move(step)
    if (to && to !== from && !isTicked(to)) pressBox(to, false)
    return to ? undefined : false
  }

  const toEnd = (last: boolean) => {
    const land = () => {
      const rows = rowsIn(ref.current)
      const to = last ? rows[rows.length - 1] : rows[0]
      if (!to) return false
      pointerLast.current = false
      show(to)
    }
    if (!reach) return land()
    // Scrolled there first; the rows render on the frame after the scroll.
    reach(last)
    requestAnimationFrame(() => requestAnimationFrame(land))
  }

  /** The row Enter and Esc act on: focused, or hovered with nothing focused. */
  const own = (): HTMLElement | null => {
    const rows = rowsIn(ref.current)
    const active = document.activeElement
    const focused = rows.find((r) => r === active)
    if (focused) return focused
    const idle = !active || active === document.body
    return idle ? current(rows) : null
  }

  /** A `rowActions` entry as a handler: on `own`'s row, moving to its answer. */
  const onRow = (act: RowAction) => () => {
    const row = own()
    const answer = row ? act(row) : false
    if (answer === false) return false
    if (answer) {
      pointerLast.current = false
      show(answer)
    }
  }

  useShortcutHandlers(
    'list',
    {
      'list.next': () => (move(1) ? undefined : false),
      'list.previous': () => (move(-1) ? undefined : false),
      'list.extendNext': selectable ? () => extend(1) : undefined,
      'list.extendPrevious': selectable ? () => extend(-1) : undefined,
      'list.toggle': selectable
        ? () => {
            const row = current(rowsIn(ref.current))
            return row && pressBox(row, false) ? undefined : false
          }
        : undefined,
      'list.range': selectable
        ? () => {
            const row = current(rowsIn(ref.current))
            return row && pressBox(row, true) ? undefined : false
          }
        : undefined,
      'list.open': () => {
        const row = own()
        if (!row) return false
        const target = row.querySelector<HTMLElement>('[data-list-open]') ?? row
        target.click()
      },
      'list.clear': () => {
        if (selected > 0 && onClear) {
          onClear()
          return
        }
        const row = own()
        if (!row || row !== document.activeElement) return false
        row.blur()
      },
      'list.first': () => toEnd(false),
      'list.last': () => toEnd(true),
      ...Object.fromEntries(
        Object.entries(rowActions).map(([id, act]) => [id, onRow(act)]),
      ),
    },
    enabled,
  )
}
