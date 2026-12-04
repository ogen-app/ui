import { TextSelection, type Transaction } from 'prosemirror-state'
import type { EditorView } from 'prosemirror-view'
import {
  brokeMeta,
  placeMeta,
  postEnd,
  splitPoint,
  threadLayout,
  threadLineInput,
  threadLineKey,
  type ThreadAction,
} from './threadLinePlugin'

/**
 * What the thread line's controls do to the body (CON-584).
 *
 * Every one is an edit of the one Markdown body — a divider added, removed or
 * moved, never a word changed — and every one is a single transaction, so one
 * undo takes it back. Written against BlockNote's document rather than its
 * block API, for the reason `breakThreadAt` gives: the halves of a split block
 * share an id until BlockNote mends it after the fact.
 *
 * A move or a merge also changes which of the server's posts a file belongs
 * to, so those return where each post's files should go now (`reindex`: the
 * new index of each of the server's posts), and the page moves them.
 */

export type ThreadEditResult = {
  /** The server's post `i` is now post `reindex[i]`; `undefined` if none moved. */
  reindex?: number[]
}

/**
 * A real divider at `pos`, the words left exactly as they were. At the start
 * of a block the divider goes in front of it; inside a paragraph the block is
 * split first — the space before the cut goes, as it does from the server's
 * split — and the divider goes between the halves.
 */
export function breakThreadAt(
  view: EditorView,
  pos: number,
  /** The server's post that now opens after the divider, if it is one. */
  index: number,
  { caret = false }: { caret?: boolean } = {},
) {
  const { state } = view
  const { blockContainer, divider } = state.schema.nodes
  if (!blockContainer || !divider) return
  const $pos = state.doc.resolve(pos)
  if (!$pos.parent.isTextblock || $pos.depth < 2) return
  const rule = blockContainer.create(null, divider.create())

  let tr: Transaction
  let opens: number
  if ($pos.parentOffset === 0) {
    const at = $pos.before($pos.depth - 1)
    tr = state.tr.insert(at, rule)
    opens = at + rule.nodeSize + 2
  } else {
    const before = $pos.parent.textBetween(0, $pos.parentOffset)
    const cut = pos - (before.length - before.trimEnd().length)
    // Splitting the paragraph and its block closes both at `cut`; the new
    // block opens two tokens later, which is where the rule goes.
    tr = state.tr.delete(cut, pos).split(cut, 2)
    tr.insert(cut + 2, rule)
    opens = cut + 2 + rule.nodeSize + 2
  }
  tr.setMeta(threadLineKey, brokeMeta(index))
  if (caret) {
    tr.setSelection(TextSelection.create(tr.doc, opens)).scrollIntoView()
  }
  view.dispatch(tr)
}

/** An empty post after post `k`'s stretch, with the caret in it. */
function addPost(view: EditorView, k: number) {
  const layout = threadLayout(view.state)
  if (!layout) return
  const post = layout.posts[k]
  if (!post) return
  const { blockContainer, divider, paragraph } = view.state.schema.nodes
  const rule = blockContainer.create(null, divider.create())
  const fresh = blockContainer.create(null, paragraph.create())
  const at = layout.segments[post.segment].to
  const tr = view.state.tr.insert(at, [rule, fresh])
  tr.setSelection(
    TextSelection.create(tr.doc, at + rule.nodeSize + 2),
  ).scrollIntoView()
  view.dispatch(tr)
}

/**
 * Post `k` swapped with the one above or below it, with the dividers between
 * them left where they were. Only posts that are a stretch of their own move:
 * one the server cut out of a longer stretch has no edges of the author's.
 */
function movePost(view: EditorView, k: number, dir: -1 | 1): ThreadEditResult {
  const { state } = view
  const layout = threadLayout(state)
  const positions = threadLineKey.getState(state)?.positions
  if (!layout || !positions) return {}
  const a = layout.posts[k]
  const b = layout.posts[k + dir]
  if (!a || !b || !a.whole || !b.whole) return {}
  const [upper, lower] = dir < 0 ? [b, a] : [a, b]
  const su = layout.segments[upper.segment]
  const sl = layout.segments[lower.segment]
  const { doc } = state
  const upperContent = doc.slice(su.from, su.to).content
  const between = doc.slice(su.to, sl.from).content
  const lowerContent = doc.slice(sl.from, sl.to).content

  const tr = state.tr.replaceWith(
    su.from,
    sl.to,
    lowerContent.append(between).append(upperContent),
  )
  // Where the two posts' words now begin: the lower one at the top of the
  // range, the upper one after it and the dividers.
  const lowerAt = su.from + (lower.start - sl.from)
  const upperAt =
    su.from + lowerContent.size + between.size + (upper.start - su.from)
  const placed = positions.map((p) =>
    p === null ? null : tr.mapping.map(p, -1),
  )
  if (upper.server !== null) placed[upper.server] = upperAt
  if (lower.server !== null) placed[lower.server] = lowerAt
  tr.setMeta(threadLineKey, placeMeta(placed))
  const caret = dir < 0 ? lowerAt : upperAt
  tr.setSelection(TextSelection.near(tr.doc.resolve(caret))).scrollIntoView()
  view.dispatch(tr)

  if (a.server === null || b.server === null) return {}
  const reindex = positions.map((_, i) => i)
  reindex[a.server] = b.server
  reindex[b.server] = a.server
  return { reindex }
}

/**
 * Post `k` joined to the one above: the divider between them goes, and every
 * block of both stays. Only a post that opens after a divider has one to lose.
 */
function mergePost(view: EditorView, k: number): ThreadEditResult {
  const { state } = view
  const layout = threadLayout(state)
  const positions = threadLineKey.getState(state)?.positions
  if (!layout || !positions) return {}
  const post = layout.posts[k]
  const prev = layout.posts[k - 1]
  if (!post || !prev || !post.first || post.segment === 0) return {}
  const above = layout.segments[post.segment - 1]
  const own = layout.segments[post.segment]
  const tr = state.tr.delete(above.to, own.from)
  // The merged post is no longer a post of its own until the server says so.
  const placed = positions.map((p) =>
    p === null ? null : tr.mapping.map(p, -1),
  )
  if (post.server !== null && prev.server !== null) placed[post.server] = null
  tr.setMeta(threadLineKey, placeMeta(placed))
  view.dispatch(tr)

  if (post.server === null || prev.server === null) return {}
  const gone = post.server
  return {
    reindex: positions.map((_, i) =>
      i < gone ? i : i === gone ? prev.server! : i - 1,
    ),
  }
}

/** Post `k`, over the limit, broken after its last full sentence that fits. */
function splitPost(view: EditorView, k: number) {
  const layout = threadLayout(view.state)
  const limit = threadLineInput(view.state)?.limit
  if (!layout || limit == null) return
  const post = layout.posts[k]
  if (!post) return
  const cut = splitPoint(view.state.doc, post.start, postEnd(layout, k), limit)
  if (!cut) return
  breakThreadAt(view, cut.pos, -1, { caret: true })
}

/** The server's length break before post `k`, kept as a divider of the author's. */
function keepBreak(view: EditorView, k: number) {
  const layout = threadLayout(view.state)
  const post = layout?.posts[k]
  if (!post) return
  breakThreadAt(view, post.start, post.server ?? -1)
}

/** Runs one of the line's controls; `media` is the page's, not the body's. */
export function runThreadAction(
  view: EditorView,
  action: ThreadAction,
  index: number,
): ThreadEditResult {
  switch (action) {
    case 'add':
      addPost(view, index)
      return {}
    case 'up':
      return movePost(view, index, -1)
    case 'down':
      return movePost(view, index, 1)
    case 'merge':
      return mergePost(view, index)
    case 'split':
      splitPost(view, index)
      return {}
    case 'keep':
      keepBreak(view, index)
      return {}
    case 'media':
      return {}
  }
}
