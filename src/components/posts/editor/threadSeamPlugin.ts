import {
  Plugin,
  PluginKey,
  TextSelection,
  type EditorState,
} from 'prosemirror-state'
import { Decoration, DecorationSet, type EditorView } from 'prosemirror-view'
import { DIVIDER_MARK, locatePosts } from '@/lib/threadSeams'

/**
 * A thread drawn as a thread in its editor (CON-557): a labelled seam where
 * each post begins, as ProseMirror decorations.
 *
 * Decorations rather than a block of our own, for the reason the quality marks
 * are (`quality/highlightPlugin`): they are not in the document, so they never
 * reach the Markdown the editor saves, never mark the post dirty and never
 * enter undo history. The body with its `***` dividers stays exactly what it
 * was — one Markdown body, split by the server — and this only draws it.
 *
 * Every word on a seam arrives already written (the page holds `t`), and what
 * the author does to one — break here, drop a file on a post, move the caret
 * into another — leaves as an event on the editor's DOM, because the plugin is
 * built once with the editor and has no props to call back through.
 */

/** One seam, worded by the page: the post it opens and what to say about it. */
export type ThreadSeamSpec = {
  /** "Post 2 · 87 / 280 · 1 image" — what the seam shows. */
  label: string
  /** "Post 2 of 4, 87 of 280 characters" — what a screen reader hears. */
  aria: string
  /** Something on this post needs doing: drawn in the warning colour. */
  warn: boolean
  /**
   * Why the post before ends here: the author's divider, or the server's cut
   * at the limit (`auto`, drawn dashed with a way to make it real). The first
   * post has no post before it.
   */
  kind: 'start' | 'divider' | 'auto'
  /** The post's opening words, to find it by (`lib/threadSeams.seamNeedle`). */
  needle: string
  /**
   * The previous post's closing words (`lib/threadSeams.seamTail`), on a post
   * cut from it for length: it is looked for after them.
   */
  tailBefore?: string
}

export type ThreadSeamInput = {
  seams: ThreadSeamSpec[]
  /**
   * The seams describe an older body than the one on screen: drawn dimmed,
   * carried along through edits, and never moved on a keystroke.
   */
  stale: boolean
  /** A submitted post: seams are read-only, and nothing can be dropped. */
  locked: boolean
  /** The words on an auto seam's button. */
  breakLabel: string
}

/** The author asked for a real divider where a seam is (`detail`: its position). */
export const THREAD_BREAK_EVENT = 'threadseam:break'
/** Files dropped on a post (`detail`: the files and the post's 0-based index). */
export const THREAD_DROP_EVENT = 'threadseam:drop'
/** The caret moved into another post (`detail`: its 0-based index, or `null`). */
export const THREAD_CURRENT_EVENT = 'threadseam:current'

export type ThreadBreakDetail = { pos: number; index: number }
export type ThreadDropDetail = { files: File[]; index: number }
export type ThreadCurrentDetail = number | null

type SeamState = {
  input: ThreadSeamInput | null
  /** Where each post starts, as a document position; `null` if not found. */
  positions: (number | null)[]
  current: number | null
  decorations: DecorationSet
}

type Meta =
  | {
      type: 'set'
      input: ThreadSeamInput | null
      /** Look the seams up again even if the split is the same one. */
      relocate: boolean
    }
  /**
   * The step that made a seam a divider ("Break here myself"): that seam
   * follows its text to the start of the new block, past the divider, rather
   * than staying at the end of the block before. Its position is kept, so a
   * drop or a preview click still finds the post — and an undo carries it
   * back to the cut, where it is a length break again.
   */
  | { type: 'broke'; index: number }

export const threadSeamKey = new PluginKey<SeamState>('threadSeams')

type Doc = EditorState['doc']

const EMPTY: SeamState = {
  input: null,
  positions: [],
  current: null,
  decorations: DecorationSet.empty,
}

/**
 * The body as one string, with the document position of every character. A
 * divider block is a `DIVIDER_MARK` of its own, so the search can tell which
 * side of the author's break a phrase is on.
 */
function flatten(doc: Doc) {
  let text = ''
  const pos: number[] = []
  doc.descendants((node, at) => {
    if (node.type.name === 'divider') {
      if (text.length > 0) {
        text += '\n'
        pos.push(-1)
      }
      text += DIVIDER_MARK
      pos.push(-1)
      return false
    }
    if (!node.isTextblock) return true
    if (text.length > 0) {
      text += '\n'
      pos.push(-1)
    }
    node.forEach((child, offset) => {
      const base = at + 1 + offset
      if (child.isText && child.text) {
        for (let i = 0; i < child.text.length; i++) pos.push(base + i)
        text += child.text
      } else {
        pos.push(base)
        text += ' '
      }
    })
    return false
  })
  return { text, pos }
}

function locate(doc: Doc, seams: ThreadSeamSpec[]): (number | null)[] {
  const { text, pos } = flatten(doc)
  return locatePosts(
    text,
    seams.map((s) => ({
      needle: s.needle,
      after: s.kind,
      tailBefore: s.tailBefore,
    })),
  ).map((at) => (at === null || pos[at] < 0 ? null : pos[at]))
}

/**
 * Whether two inputs describe the same split: the same posts, opening the same
 * way and ending for the same reasons. Then the seams already on screen — carried
 * through every edit since — are where they belong, and looking again would
 * look for an opening the author may have just rewritten.
 */
function sameSplit(a: ThreadSeamInput | null, b: ThreadSeamInput) {
  return (
    !!a &&
    a.seams.length === b.seams.length &&
    a.seams.every(
      (s, i) =>
        s.needle === b.seams[i].needle &&
        s.kind === b.seams[i].kind &&
        s.tailBefore === b.seams[i].tailBefore,
    )
  )
}

/** The post a document position falls in: the last one starting at or before it. */
export function postAt(positions: (number | null)[], at: number): number {
  let index = 0
  positions.forEach((p, i) => {
    if (p !== null && p <= at) index = i
  })
  return index
}

/** Whether the seams are worth drawing — a thread of one has none to draw. */
function drawn(state: SeamState): boolean {
  return !!state.input && state.input.seams.length > 1
}

function seamDOM(
  spec: ThreadSeamSpec,
  index: number,
  input: ThreadSeamInput,
  inline: boolean,
) {
  return (view: EditorView, getPos: () => number | undefined) => {
    const seam = document.createElement('span')
    seam.className = [
      'thread-seam',
      `thread-seam--${spec.kind}`,
      spec.warn && 'thread-seam--warn',
      input.stale && 'thread-seam--stale',
      inline && 'thread-seam--inline',
    ]
      .filter(Boolean)
      .join(' ')
    seam.contentEditable = 'false'
    seam.setAttribute('role', 'separator')
    seam.setAttribute('aria-label', spec.aria)
    seam.dataset.threadSeam = String(index)

    const label = document.createElement('span')
    label.className = 'thread-seam__label'
    label.setAttribute('aria-hidden', 'true')
    label.textContent = spec.label
    seam.append(label)

    if (spec.kind === 'auto' && !input.locked) {
      const button = document.createElement('button')
      button.type = 'button'
      button.className = 'thread-seam__break'
      button.textContent = input.breakLabel
      // Keep the caret where it was: a press in a widget would otherwise move
      // the selection before the click lands.
      button.addEventListener('mousedown', (e) => e.preventDefault())
      button.addEventListener('click', (e) => {
        e.preventDefault()
        const pos = getPos()
        if (pos === undefined) return
        view.dom.dispatchEvent(
          new CustomEvent<ThreadBreakDetail>(THREAD_BREAK_EVENT, {
            detail: { pos, index },
          }),
        )
      })
      seam.append(button)
    }
    return seam
  }
}

/** Whether the block holding `$pos` comes straight after a divider block. */
function followsDivider($pos: ReturnType<Doc['resolve']>): boolean {
  const depth = $pos.depth - 2
  if (depth < 0) return false
  const index = $pos.index(depth)
  if (index === 0) return false
  return $pos.node(depth).child(index - 1).firstChild?.type.name === 'divider'
}

function decorate(doc: Doc, state: Omit<SeamState, 'decorations'>) {
  const { input, positions, current } = state
  if (!input || input.seams.length < 2) return DecorationSet.empty
  const decorations: Decoration[] = []

  positions.forEach((pos, i) => {
    if (pos === null) return
    const $pos = doc.resolve(pos)
    const inline = $pos.parent.isTextblock && $pos.parentOffset > 0
    // A length break the author has since made a divider of is drawn as one —
    // solid, and offering no second divider — until the next answer says so
    // itself. Undo takes the divider away, and the seam is a length break
    // again.
    const spec =
      input.seams[i].kind === 'auto' && !inline && followsDivider($pos)
        ? { ...input.seams[i], kind: 'divider' as const }
        : input.seams[i]
    decorations.push(
      Decoration.widget(pos, seamDOM(spec, i, input, inline), {
        side: -1,
        // Rebuilt only when what it shows changes, not on every keystroke.
        key: `seam:${i}:${spec.kind}:${spec.warn}:${input.stale}:${input.locked}:${inline}:${spec.label}`,
        ignoreSelection: true,
      }),
    )

    // The author's divider becomes the seam's rule, between the post before
    // and this one's label.
    if (spec.kind === 'divider') {
      let from = 0
      for (const p of positions.slice(0, i)) if (p !== null) from = p
      doc.nodesBetween(from, pos, (node, at) => {
        if (node.type.name === 'divider') {
          decorations.push(
            Decoration.node(at, at + node.nodeSize, {
              class: 'thread-seam-rule',
            }),
          )
        }
        return true
      })
    }
  })

  // The post holding the caret, tinted quietly, block by block.
  if (current !== null && positions[current] != null) {
    const start = positions[current] as number
    const end =
      positions.slice(current + 1).find((p) => p !== null) ?? doc.content.size
    doc.descendants((node, at) => {
      if (!node.isTextblock) return true
      const nodeEnd = at + node.nodeSize
      if (nodeEnd > start && at < end) {
        decorations.push(
          Decoration.node(at, nodeEnd, { class: 'thread-post-current' }),
        )
      }
      return false
    })
  }

  return DecorationSet.create(doc, decorations)
}

function currentOf(state: EditorState, value: SeamState): number | null {
  if (!drawn(value)) return null
  return postAt(value.positions, state.selection.head)
}

/** The plugin; the editor mounts one per instance. */
export function threadSeamPlugin() {
  return new Plugin<SeamState>({
    key: threadSeamKey,
    state: {
      init: () => EMPTY,
      apply(tr, value, _old, state) {
        const meta = tr.getMeta(threadSeamKey) as Meta | undefined
        let next: Omit<SeamState, 'decorations'> = value
        if (meta?.type === 'set') {
          if (!meta.input) return EMPTY
          // Looked for again only when the split itself is new — never when
          // only the answer's freshness or a label changed, and never on a
          // keystroke, which only carries the seams along. A body replaced
          // from outside asks for it outright.
          next = {
            ...value,
            input: meta.input,
            positions:
              !meta.relocate && sameSplit(value.input, meta.input)
                ? value.positions
                : locate(state.doc, meta.input.seams),
          }
        } else if (tr.docChanged && value.positions.length > 0) {
          next = {
            ...value,
            // `-1`: text typed at the very start of a post belongs to it, so
            // its seam stays in front.
            positions: value.positions.map((p, i) =>
              p === null
                ? null
                : tr.mapping.map(
                    p,
                    meta?.type === 'broke' && meta.index === i ? 1 : -1,
                  ),
            ),
          }
        } else if (!tr.selectionSet) {
          return value
        }
        const current = currentOf(state, { ...value, ...next })
        if (next === value && current === value.current && !tr.docChanged) {
          return value
        }
        const settled = { ...next, current }
        return { ...settled, decorations: decorate(state.doc, settled) }
      },
    },
    props: {
      decorations: (state) => threadSeamKey.getState(state)?.decorations,
      handleDrop(view, event) {
        const value = threadSeamKey.getState(view.state)
        const files = event.dataTransfer?.files
        if (!value || !drawn(value) || value.input?.locked) return false
        if (!files || files.length === 0) return false
        const at = view.posAtCoords({ left: event.clientX, top: event.clientY })
        const index = postAt(value.positions, at?.pos ?? 0)
        event.preventDefault()
        view.dom.dispatchEvent(
          new CustomEvent<ThreadDropDetail>(THREAD_DROP_EVENT, {
            detail: { files: Array.from(files), index },
          }),
        )
        // Taken: on a thread a file is the post's, never an image block.
        return true
      },
    },
    view() {
      let reported: number | null | undefined
      return {
        update(view: EditorView) {
          const value = threadSeamKey.getState(view.state)
          const current = value?.current ?? null
          if (current === reported) return
          reported = current
          view.dom.dispatchEvent(
            new CustomEvent<ThreadCurrentDetail>(THREAD_CURRENT_EVENT, {
              detail: current,
            }),
          )
        },
      }
    },
  })
}

/** Hands the plugin its seams (or `null` to clear them), changing no content. */
/** The meta on the step that made a seam a divider — see `Meta`. */
export function brokeSeamMeta(index: number): Meta {
  return { type: 'broke', index }
}

export function setThreadSeams(
  view: EditorView,
  input: ThreadSeamInput | null,
  { relocate = false }: { relocate?: boolean } = {},
) {
  view.dispatch(
    view.state.tr
      .setMeta(threadSeamKey, { type: 'set', input, relocate } satisfies Meta)
      .setMeta('addToHistory', false),
  )
}

/** Puts the caret at the start of a post, and brings it into view. */
export function focusThreadPost(view: EditorView, index: number) {
  const value = threadSeamKey.getState(view.state)
  const pos = value?.positions[index]
  if (pos == null) return
  view.dispatch(
    view.state.tr
      .setSelection(TextSelection.create(view.state.doc, pos))
      .scrollIntoView(),
  )
  view.focus()
}
