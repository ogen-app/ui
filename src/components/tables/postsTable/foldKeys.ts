import { findScrollParent } from '@/lib/scrollParent'

/**
 * → and ← on a posts list's rows (CON-640), as `useListKeys` row actions: a
 * folded row opens and closes, staying where it is; a post under one goes
 * back up to it. Any other row passes them on (`false`).
 *
 * Read off the DOM like the rest of the list keys. A folded row's caret says
 * which row it is (`data-fold-toggle`), and a post's link names its folded
 * row and its place under it (`data-fold-member`, `data-fold-index`), so ←
 * can find the folded row even once it has scrolled out of the virtual
 * table's rendered window.
 */

const caretOf = (row: ParentNode) =>
  row.querySelector<HTMLElement>('[data-fold-toggle]')

/** The rendered row of folded row `id`, if it is rendered. */
function foldedRow(within: ParentNode, id: string): HTMLElement | null {
  return (
    within
      .querySelector<HTMLElement>(`[data-fold-toggle="${id}"]`)
      ?.closest<HTMLElement>('[data-list-row]') ?? null
  )
}

export const FOLD_KEYS = {
  'list.expand': (row: HTMLElement) => {
    const caret = caretOf(row)
    if (!caret) return false
    if (caret.getAttribute('aria-expanded') !== 'true') caret.click()
    return row
  },
  'list.collapse': (row: HTMLElement): HTMLElement | false | void => {
    const caret = caretOf(row)
    if (caret) {
      if (caret.getAttribute('aria-expanded') === 'true') caret.click()
      return row
    }
    const member = row.querySelector<HTMLElement>('[data-fold-member]')
    const id = member?.dataset.foldMember
    const rows = row.parentElement
    if (!member || !id || !rows) return false
    const parent = foldedRow(rows, id)
    if (parent) return parent
    // Scrolled out of the rendered window: its posts follow it directly, so
    // it is this many rows up. Scroll it back, and land on it once drawn.
    const scroller = findScrollParent(row)
    if (!scroller) return false
    const above = Number(member.dataset.foldIndex ?? 0) + 1
    scroller.scrollTop -= above * row.offsetHeight
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        const drawn = foldedRow(rows, id)
        if (!drawn) return
        drawn.focus({ preventScroll: true })
        drawn.scrollIntoView({ block: 'nearest' })
      }),
    )
  },
}
