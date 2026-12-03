import type { EditorView } from 'prosemirror-view'
import { consumeSeamMeta, threadSeamKey } from './threadSeamPlugin'

/**
 * "Break here myself" (CON-557): a real divider where the server cut a thread
 * for length, so the break the author was shown becomes one they chose.
 *
 * The words stay exactly as they were. At the start of a block the divider
 * goes in front of it; inside a paragraph the block is split at the cut first
 * — the space before the cut goes, as it did from the server's split — and the
 * divider goes between the halves. One transaction, so one undo takes it back,
 * and the next answer from the server finds a divider there: the dashed seam
 * turns solid.
 *
 * Written against BlockNote's document rather than its block API: the halves
 * of a split block share an id until BlockNote mends it after the fact, so
 * "insert before this block" cannot tell them apart.
 */
export function breakThreadAt(
  view: EditorView,
  pos: number,
  /** The seam being made real, so it is not drawn — or pressed — again. */
  index: number,
) {
  const { state } = view
  const { blockContainer, divider } = state.schema.nodes
  if (!blockContainer || !divider) return
  const $pos = state.doc.resolve(pos)
  if (!$pos.parent.isTextblock || $pos.depth < 2) return
  const rule = blockContainer.create(null, divider.create())

  if ($pos.parentOffset === 0) {
    // In front of the block that holds the text.
    view.dispatch(
      state.tr
        .insert($pos.before($pos.depth - 1), rule)
        .setMeta(threadSeamKey, consumeSeamMeta(index)),
    )
    return
  }
  const before = $pos.parent.textBetween(0, $pos.parentOffset)
  const cut = pos - (before.length - before.trimEnd().length)
  // Splitting the paragraph and its block closes both at `cut`; the new
  // block opens two tokens later, which is where the rule goes.
  const tr = state.tr.delete(cut, pos).split(cut, 2)
  view.dispatch(
    tr.insert(cut + 2, rule).setMeta(threadSeamKey, consumeSeamMeta(index)),
  )
}
