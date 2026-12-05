import {
  Plugin,
  PluginKey,
  TextSelection,
  type EditorState,
} from 'prosemirror-state'
import { Decoration, DecorationSet, type EditorView } from 'prosemirror-view'
import { DIVIDER_MARK, locatePosts } from '@/lib/threadSeams'

/**
 * A thread written as a thread (CON-584, concept B1): one writing surface,
 * each post numbered down a thread line, its counts and its actions under it.
 *
 * Decorations, for the reason the quality marks are (`quality/highlightPlugin`):
 * they are not in the document, so they never reach the Markdown the editor
 * saves, never mark the post dirty and never enter undo history. The body with
 * its `***` dividers stays exactly what it was — one Markdown body, split by
 * the server — and this only draws it. What the author does here (add a post,
 * move one, merge, split) is an edit of that body, made by `threadEdits`.
 *
 * Where each post starts is found the way CON-557's seams found it: by its
 * opening words in the editor's own text (`lib/threadSeams`), never by the
 * server's offsets, which count into Markdown the editor may not have written.
 * The author's dividers are read off the document itself, so a post the
 * server has not heard of yet — one just added, still empty — is drawn too.
 *
 * Every word arrives already written (`ThreadLineWords`), and what the author
 * presses leaves as an event on the editor's DOM, because the plugin is built
 * once with the editor and has no props to call back through.
 */

/** One post as the server split it, with what to show about it. */
export type ThreadLinePost = {
  /**
   * Why the post before ends here: the author's divider, or the server's cut
   * at the limit (`auto`, offered as a break to keep). The first has none.
   */
  kind: 'start' | 'divider' | 'auto'
  /** The post's opening words, to find it by (`lib/threadSeams.seamNeedle`). */
  needle: string
  /** The previous post's closing words, on a post cut from it for length. */
  tailBefore?: string
  /** Visible characters, as the server counted them. */
  count: number
  /** Anything the Checks row would name about this post. */
  warn: boolean
  /** How far over the limit the server found it; 0 when it is not. */
  overBy: number
  /** "1 image", "1 video" — what it carries, worded. */
  media: string[]
  /**
   * The files under the post's text; `id` is the attachment's. One with no
   * picture to draw (`src` null) is a tile carrying `label` instead.
   */
  thumbs: { id: string; src: string | null; alt: string; label: string }[]
}

/** Every word the thread line shows, written by the page that holds `t`. */
export type ThreadLineWords = {
  count: (length: number, limit: number | null) => string
  aria: (
    n: number,
    total: number,
    length: number | null,
    limit: number | null,
  ) => string
  shownInFeed: string
  addMedia: string
  moveUp: string
  moveDown: string
  merge: (n: number) => string
  addHere: string
  addEnd: string
  autoBreak: string
  keepBreak: string
  over: (by: number) => string
  splitAfter: (words: string) => string
  empty: string
  write: (n: number) => string
  /** A file under post `n`, and how to move it from the keyboard. */
  file: (name: string, n: number) => string
  /** What a picture with no description is called in that sentence. */
  image: string
}

export type ThreadLineInput = {
  posts: ThreadLinePost[]
  /** The per-post ceiling, or `null` when the rule names none. */
  limit: number | null
  /** The answer is about an older body: counts dimmed, positions carried. */
  stale: boolean
  /** A submitted post or a frozen editor: drawn, but nothing to press. */
  locked: boolean
  words: ThreadLineWords
}

export type ThreadAction =
  'media' | 'up' | 'down' | 'merge' | 'add' | 'split' | 'keep'

/** The author pressed one of a post's controls (`detail`: which, on which). */
export const THREAD_ACTION_EVENT = 'threadline:action'
/** Files dropped on a post (`detail`: the files and the server's post index). */
export const THREAD_DROP_EVENT = 'threadline:drop'
/** The caret moved into another post (`detail`: the server's index, or `null`). */
export const THREAD_CURRENT_EVENT = 'threadline:current'
/** Files dropped on a post the server has not counted yet: nowhere to go. */
export const THREAD_DROP_REFUSED_EVENT = 'threadline:dropRefused'
/** A post's picture dragged onto another post (`detail`: which, onto which). */
export const THREAD_MOVE_EVENT = 'threadline:move'

/**
 * What a picture under a post carries while it is dragged: its attachment's
 * id, under a type of its own, so no other drop — a file, the body's text —
 * can be mistaken for it, and it cannot land in the body as an image.
 */
const THREAD_FILE_TYPE = 'application/x-ogen-thread-file'

/** `index` is the post as drawn, counting posts the server has not seen yet. */
export type ThreadActionDetail = { action: ThreadAction; index: number }
export type ThreadDropDetail = { files: File[]; index: number }
/** `index` is the server's post the picture was dropped on. */
export type ThreadMoveDetail = { attachmentId: string; index: number }
export type ThreadCurrentDetail = number | null

type Doc = EditorState['doc']

/** One top-level block of the body. */
type Block = {
  from: number
  to: number
  divider: boolean
  /** Where its first line of text starts; `null` for a block with none. */
  textStart: number | null
  empty: boolean
}

/** A stretch of blocks between two of the author's dividers. */
export type Segment = { blocks: Block[]; from: number; to: number }

/** A post as drawn: the server's, or one only the author's dividers make. */
export type LinePost = {
  /** Where its number goes: the start of its first words. */
  start: number
  segment: number
  /** Its index in the server's split, or `null` for one the server lacks. */
  server: number | null
  /** No words yet — a post just added, or two dividers in a row. */
  empty: boolean
  /** The only post in its segment: it can be moved and merged whole. */
  whole: boolean
  /** The first post of its segment: the one after the divider. */
  first: boolean
}

export type ThreadLayout = { segments: Segment[]; posts: LinePost[] }

type LineState = {
  input: ThreadLineInput | null
  /** Where each of the server's posts starts; `null` if not found. */
  positions: (number | null)[]
  /** The drawn post holding the caret. */
  active: number | null
  decorations: DecorationSet
}

type Meta =
  | { type: 'set'; input: ThreadLineInput | null; relocate: boolean }
  /**
   * The step that made a length break a divider: that post's start follows
   * its text past the new divider rather than staying before it.
   */
  | { type: 'broke'; index: number }
  /**
   * A move or a merge, which says itself where each post now starts: mapping
   * positions through a replaced range would pile them all at its edge.
   */
  | { type: 'place'; positions: (number | null)[] }

export const threadLineKey = new PluginKey<LineState>('threadLine')

/**
 * The meta prosemirror-history (BlockNote's undo, via `@tiptap/pm/history`)
 * puts on an undo or a redo: its plugin key, `history`, as a string.
 */
export const HISTORY_META = 'history$'

const EMPTY: LineState = {
  input: null,
  positions: [],
  active: null,
  decorations: DecorationSet.empty,
}

/** The body as one string, with the document position of every character. */
function flatten(doc: Doc, from = 0, to = doc.content.size) {
  let text = ''
  const pos: number[] = []
  /**
   * What publishing adds after a character: a link goes out as
   * "label (url)" (`lib/socialText`), so its last character carries the URL.
   */
  const extra: number[] = []
  /** The link each character is part of, if any: no cut goes inside one. */
  const link: (string | null)[] = []
  const push = (p: number, ch: string, href: string | null = null) => {
    pos.push(p)
    extra.push(0)
    link.push(href)
    text += ch
  }
  doc.nodesBetween(from, to, (node, at) => {
    if (node.type.name === 'divider') {
      if (text.length > 0) push(-1, '\n')
      push(-1, DIVIDER_MARK)
      return false
    }
    if (!node.isTextblock) return true
    if (text.length > 0) push(-1, '\n')
    let label = ''
    node.forEach((child, offset, index) => {
      const base = at + 1 + offset
      if (child.isText && child.text) {
        const href = linkOf(child)
        for (let i = 0; i < child.text.length; i++) {
          const p = base + i
          if (p < from || p >= to) continue
          push(p, child.text[i], href)
        }
        label = href ? label + child.text : ''
        const next = index + 1 < node.childCount ? node.child(index + 1) : null
        if (href && (!next || linkOf(next) !== href) && extra.length > 0) {
          if (label !== href) extra[extra.length - 1] += href.length + 3
          label = ''
        }
      } else if (base >= from && base < to) {
        push(base, ' ')
      }
    })
    return false
  })
  return { text, pos, extra, link }
}

/** The URL a piece of text links to, if it does. */
function linkOf(node: Doc): string | null {
  const mark = node.marks.find((m) => m.type.name === 'link')
  return mark ? String(mark.attrs.href ?? '') || null : null
}

function locate(doc: Doc, posts: ThreadLinePost[]): (number | null)[] {
  const { text, pos } = flatten(doc)
  return locatePosts(
    text,
    posts.map((p) => ({
      needle: p.needle,
      after: p.kind,
      tailBefore: p.tailBefore,
    })),
  ).map((at) => (at === null || pos[at] < 0 ? null : pos[at]))
}

function sameSplit(a: ThreadLineInput | null, b: ThreadLineInput) {
  return (
    !!a &&
    a.posts.length === b.posts.length &&
    a.posts.every(
      (p, i) =>
        p.needle === b.posts[i].needle &&
        p.kind === b.posts[i].kind &&
        p.tailBefore === b.posts[i].tailBefore,
    )
  )
}

/** The body's top-level blocks, in order. */
function blocksOf(doc: Doc): Block[] {
  const root = doc.firstChild
  if (!root) return []
  const out: Block[] = []
  root.forEach((node, offset) => {
    const from = 1 + offset
    const divider = node.firstChild?.type.name === 'divider'
    let textStart: number | null = null
    node.descendants((n, at) => {
      if (textStart !== null) return false
      if (n.isTextblock) {
        textStart = from + 1 + at + 1
        return false
      }
      return true
    })
    out.push({
      from,
      to: from + node.nodeSize,
      divider,
      textStart,
      empty: !divider && node.textContent.trim() === '',
    })
  })
  return out
}

/**
 * The thread as it is drawn: the body's segments, and in each the server's
 * posts that were found there — or, where none was, one post of the author's
 * own making, empty or not yet answered for.
 */
export function layoutOf(doc: Doc, positions: (number | null)[]): ThreadLayout {
  const segments: Segment[] = []
  let current: Block[] = []
  const close = () => {
    if (current.length > 0) {
      segments.push({
        blocks: current,
        from: current[0].from,
        to: current[current.length - 1].to,
      })
    }
    current = []
  }
  for (const block of blocksOf(doc)) {
    if (block.divider) close()
    else current.push(block)
  }
  close()

  const posts: LinePost[] = []
  segments.forEach((segment, s) => {
    const found = positions
      .map((p, i) => ({ p, i }))
      .filter(
        (x): x is { p: number; i: number } =>
          x.p !== null && x.p >= segment.from && x.p < segment.to,
      )
      .sort((a, b) => a.p - b.p)
    if (found.length === 0) {
      const textStart =
        segment.blocks.find((b) => b.textStart !== null)?.textStart ??
        segment.from + 1
      posts.push({
        start: textStart,
        segment: s,
        server: null,
        empty: segment.blocks.every((b) => b.empty),
        whole: true,
        first: true,
      })
      return
    }
    found.forEach(({ p, i }, k) => {
      posts.push({
        start: p,
        segment: s,
        server: i,
        empty: false,
        whole: found.length === 1,
        first: k === 0,
      })
    })
  })
  return { segments, posts }
}

/** The post a document position falls in: the last one starting at or before it. */
export function postAt(starts: (number | null)[], at: number): number {
  let index = 0
  starts.forEach((p, i) => {
    if (p !== null && p <= at) index = i
  })
  return index
}

/**
 * The server's post a drop landed on, or `null` for one it has not counted
 * yet. Under a post's foot it is that post — the foot is drawn where the next
 * one starts — and anywhere else it is the post holding the drop's position.
 */
function serverPostAt(
  view: EditorView,
  value: LineState,
  event: DragEvent,
): number | null {
  const layout = layoutOf(view.state.doc, value.positions)
  const foot =
    event.target instanceof Element
      ? event.target.closest<HTMLElement>('[data-thread-post]')
      : null
  const k = foot
    ? Number(foot.dataset.threadPost)
    : postAt(
        layout.posts.map((p) => p.start),
        view.posAtCoords({ left: event.clientX, top: event.clientY })?.pos ?? 0,
      )
  return layout.posts[k]?.server ?? null
}

/** Where a post ends: the next post's start in its segment, or its segment's end. */
export function postEnd(layout: ThreadLayout, index: number): number {
  const post = layout.posts[index]
  const next = layout.posts[index + 1]
  if (next && next.segment === post.segment) return next.start
  return layout.segments[post.segment].to
}

/**
 * Where to break a post that is over the limit: after its last full sentence
 * that fits, otherwise at its last space that does. `null` when nothing fits —
 * a first word longer than the limit — or the post is not over it.
 *
 * Counted on the editor's text, which is the visible text: the server's count
 * decides whether the post is over, and this only picks a sensible place to
 * cut. Blocks count as the blank line between them.
 */
export function splitPoint(
  doc: Doc,
  from: number,
  to: number,
  limit: number,
): { pos: number; words: string } | null {
  const { text, pos, extra, link } = flatten(doc, from, to)
  // A block break is a paragraph break in the published text: two characters.
  const visible: number[] = []
  let count = 0
  for (let i = 0; i < text.length; i++) {
    // Characters as the server counts them, one per code point: the second
    // half of a surrogate pair (an emoji, say) adds nothing.
    const low =
      /[\uDC00-\uDFFF]/.test(text[i]) &&
      i > 0 &&
      /[\uD800-\uDBFF]/.test(text[i - 1])
    count += (low ? 0 : text[i] === '\n' ? 2 : 1) + extra[i]
    visible.push(count)
  }
  let sentence = -1
  let space = -1
  for (let i = 1; i < text.length; i++) {
    const before = text[i - 1]
    if (!/\s/.test(text[i]) || /\s/.test(before)) continue
    // `i` is whitespace after a word: the post would end at `i`.
    if (visible[i - 1] > limit) break
    // Never inside a link's label: its URL is published after the label, so
    // a cut there would leave the first half's count unknowable.
    if (link[i] !== null && link[i] === link[i - 1]) continue
    // The end of a paragraph or of a sentence: where a person would break.
    if (
      text[i] === '\n' ||
      /[.!?…]["'”’)\]]?$/.test(text.slice(Math.max(0, i - 2), i))
    ) {
      sentence = i
    }
    space = i
  }
  const cut = sentence > 0 ? sentence : space
  if (cut <= 0) return null
  // The next post opens at the first character after the whitespace.
  let next = cut
  while (next < text.length && /[\s⁣]/.test(text[next])) next++
  if (next >= text.length || pos[next] < 0) return null
  const head = text.slice(0, cut).replace(/\s+/g, ' ').trim()
  const words = head.split(' ').slice(-3).join(' ')
  return { pos: pos[next], words }
}

function drawn(state: Omit<LineState, 'decorations'>): boolean {
  return !!state.input && state.input.posts.length > 0
}

function activeOf(
  state: EditorState,
  value: Omit<LineState, 'decorations' | 'active'>,
): number | null {
  if (!drawn({ ...value, active: null })) return null
  const layout = layoutOf(state.doc, value.positions)
  if (layout.posts.length === 0) return null
  return postAt(
    layout.posts.map((p) => p.start),
    state.selection.head,
  )
}

/** A control on the line: a real button, which keeps the caret where it is. */
function button(
  view: EditorView,
  label: string,
  action: ThreadAction,
  index: number,
  className: string,
) {
  const b = document.createElement('button')
  b.type = 'button'
  b.className = className
  b.textContent = label
  b.addEventListener('mousedown', (e) => e.preventDefault())
  b.addEventListener('click', (e) => {
    e.preventDefault()
    view.dom.dispatchEvent(
      new CustomEvent<ThreadActionDetail>(THREAD_ACTION_EVENT, {
        detail: { action, index },
      }),
    )
  })
  return b
}

type Drawn = {
  layout: ThreadLayout
  input: ThreadLineInput
  active: number | null
  doc: Doc
}

/** The number in the gutter, opening a post. */
function numberDOM(d: Drawn, k: number) {
  return () => {
    const post = d.layout.posts[k]
    const spec = post.server === null ? null : d.input.posts[post.server]
    const mark = document.createElement('span')
    mark.className = [
      'thread-num',
      k === d.active && 'thread-num--current',
      spec?.warn && 'thread-num--warn',
    ]
      .filter(Boolean)
      .join(' ')
    mark.contentEditable = 'false'
    mark.setAttribute('role', 'separator')
    mark.setAttribute(
      'aria-label',
      d.input.words.aria(
        k + 1,
        d.layout.posts.length,
        spec ? spec.count : post.empty ? 0 : null,
        d.input.limit,
      ),
    )
    mark.textContent = String(k + 1)
    return mark
  }
}

/**
 * A file moved from the keyboard, to be focused again where it lands — in
 * this editor, on the post it was sent to. Kept until the file is drawn
 * there, because the move waits on a save and the line can be redrawn in the
 * meantime (a new split, the caret moving) with the file still on its old
 * post. One request at a time: the next keyboard move replaces it.
 */
const refocus = new WeakMap<EditorView, { id: string; index: number }>()

/**
 * Whether a file landing may take the focus: only from nobody — the tile that
 * had it was redrawn away — never from something the author chose meanwhile,
 * such as a click into the text while the move was saving.
 */
function focusIsFree(): boolean {
  const active = document.activeElement
  return !active || active === document.body || !active.isConnected
}

/** What goes under a post: its pictures, its counts and actions, its problem. */
function footDOM(view: EditorView, d: Drawn, k: number) {
  const { input, layout } = d
  const post = layout.posts[k]
  const spec = post.server === null ? null : input.posts[post.server]
  const { words, locked } = input
  const foot = document.createElement('div')
  foot.className = [
    'thread-foot',
    k === d.active && 'thread-foot--current',
    input.stale && 'thread-foot--stale',
  ]
    .filter(Boolean)
    .join(' ')
  foot.contentEditable = 'false'
  // Which post this foot is under, for a picture dropped on it: the foot sits
  // where the next post starts, so the drop's position alone would name that
  // one instead.
  foot.dataset.threadPost = String(k)

  if (spec && spec.thumbs.length > 0) {
    const thumbs = document.createElement('div')
    thumbs.className = 'thread-thumbs'
    for (const t of spec.thumbs) {
      let tile: HTMLElement
      if (t.src) {
        const img = document.createElement('img')
        img.src = t.src
        img.alt = t.alt
        tile = img
      } else {
        tile = document.createElement('span')
        tile.textContent = t.label
      }
      tile.className = t.src
        ? 'thread-thumb'
        : 'thread-thumb thread-thumb--file'
      // A file is moved to another post by dragging it there, or from the
      // keyboard with Alt+Up and Alt+Down (CON-585): the thread line is the
      // one place a file is put on a post.
      tile.draggable = !locked
      if (!locked) {
        tile.tabIndex = 0
        tile.setAttribute(
          'aria-label',
          words.file(t.alt || t.label || words.image, k + 1),
        )
        tile.addEventListener('dragstart', (event) => {
          if (!event.dataTransfer) return
          event.dataTransfer.setData(THREAD_FILE_TYPE, t.id)
          event.dataTransfer.effectAllowed = 'move'
        })
        tile.addEventListener('keydown', (event) => {
          if (!event.altKey) return
          const step =
            event.key === 'ArrowUp' || event.key === 'ArrowLeft'
              ? -1
              : event.key === 'ArrowDown' || event.key === 'ArrowRight'
                ? 1
                : 0
          if (step === 0) return
          event.preventDefault()
          event.stopPropagation()
          // The nearest post the server has counted: one just added has no
          // index to put a file on yet, and is stepped over.
          for (let j = k + step; j >= 0 && j < layout.posts.length; j += step) {
            const server = layout.posts[j].server
            if (server === null) continue
            refocus.set(view, { id: t.id, index: server })
            view.dom.dispatchEvent(
              new CustomEvent<ThreadMoveDetail>(THREAD_MOVE_EVENT, {
                detail: { attachmentId: t.id, index: server },
              }),
            )
            return
          }
        })
        // Moved from the keyboard: the tile is drawn again under its new
        // post, and the focus goes with it rather than back to the page.
        const wanted = refocus.get(view)
        if (wanted?.id === t.id && wanted.index === post.server) {
          refocus.delete(view)
          queueMicrotask(() => {
            if (tile.isConnected && focusIsFree()) tile.focus()
          })
        }
      }
      thumbs.append(tile)
    }
    foot.append(thumbs)
  }

  const meta = document.createElement('div')
  meta.className = 'thread-meta'
  const left = document.createElement('div')
  left.className = 'thread-meta__left'
  if (k === 0) {
    const kicker = document.createElement('span')
    kicker.className = 'thread-kicker'
    kicker.textContent = words.shownInFeed
    left.append(kicker)
  }
  if (!locked) {
    const actions = document.createElement('div')
    actions.className = 'thread-actions'
    const prev = layout.posts[k - 1]
    const next = layout.posts[k + 1]
    if (post.server !== null) {
      actions.append(button(view, words.addMedia, 'media', k, 'thread-action'))
    }
    if (k > 0 && post.whole && prev?.whole) {
      actions.append(button(view, words.moveUp, 'up', k, 'thread-action'))
    }
    if (next && post.whole && next.whole) {
      actions.append(button(view, words.moveDown, 'down', k, 'thread-action'))
    }
    if (k > 0 && post.first) {
      actions.append(button(view, words.merge(k), 'merge', k, 'thread-action'))
    }
    if (actions.childElementCount > 0) left.append(actions)
  }
  meta.append(left)

  const figs = document.createElement('div')
  figs.className = 'thread-figs'
  for (const m of spec?.media ?? []) {
    const span = document.createElement('span')
    span.textContent = m
    figs.append(span)
  }
  if (spec || post.empty) {
    const count = document.createElement('span')
    count.className = spec?.overBy
      ? 'thread-count thread-count--over'
      : 'thread-count'
    count.textContent = words.count(spec ? spec.count : 0, input.limit)
    figs.append(count)
  }
  meta.append(figs)
  foot.append(meta)

  if (spec && spec.overBy > 0) {
    const flag = document.createElement('div')
    flag.className = 'thread-flag'
    const text = document.createElement('span')
    text.textContent = words.over(spec.overBy)
    flag.append(text)
    const cut =
      !locked && input.limit !== null
        ? splitPoint(d.doc, post.start, postEnd(layout, k), input.limit)
        : null
    if (cut) {
      flag.append(
        button(view, words.splitAfter(cut.words), 'split', k, 'thread-go'),
      )
    }
    foot.append(flag)
  } else if (post.empty && layout.posts.length > 1) {
    const flag = document.createElement('div')
    flag.className = 'thread-flag thread-flag--quiet'
    flag.textContent = words.empty
    foot.append(flag)
  }
  return foot
}

/** The line between two posts the author broke: where a post can be added. */
function gapDOM(view: EditorView, d: Drawn, k: number, end: boolean) {
  const gap = document.createElement('div')
  gap.className = ['thread-gap', end && 'thread-gap--end']
    .filter(Boolean)
    .join(' ')
  gap.contentEditable = 'false'
  if (!d.input.locked) {
    const add = button(view, '', 'add', k, 'thread-add')
    const plus = document.createElement('span')
    plus.className = 'thread-add__plus'
    plus.setAttribute('aria-hidden', 'true')
    plus.textContent = '+'
    const label = document.createElement('span')
    label.className = 'thread-add__label'
    label.textContent = end ? d.input.words.addEnd : d.input.words.addHere
    add.append(plus, label)
    gap.append(add)
  }
  return gap
}

/** Where the server cut for length: a break the author can keep. */
function suggestDOM(view: EditorView, d: Drawn, k: number) {
  const row = document.createElement('div')
  row.className = 'thread-suggest'
  row.contentEditable = 'false'
  const label = document.createElement('span')
  label.className = 'thread-suggest__label'
  label.textContent = d.input.words.autoBreak
  const line = document.createElement('span')
  line.className = 'thread-suggest__line'
  line.setAttribute('aria-hidden', 'true')
  row.append(label, line)
  if (!d.input.locked) {
    row.append(button(view, d.input.words.keepBreak, 'keep', k, 'thread-go'))
  }
  return row
}

/**
 * A number per set of words, so a widget is rebuilt when the language changes
 * — the page builds a new set then — and not otherwise.
 */
const wordsIds = new WeakMap<ThreadLineWords, number>()
let nextWordsId = 0
function wordsId(words: ThreadLineWords): number {
  let id = wordsIds.get(words)
  if (id === undefined) {
    id = ++nextWordsId
    wordsIds.set(words, id)
  }
  return id
}

function decorate(doc: Doc, state: Omit<LineState, 'decorations'>) {
  const { input, positions, active } = state
  if (!input || !drawn(state)) return DecorationSet.empty
  const layout = layoutOf(doc, positions)
  if (layout.posts.length === 0) return DecorationSet.empty
  const d: Drawn = { layout, input, active, doc }
  const decorations: Decoration[] = []
  const fingerprint = `${input.stale}:${input.locked}:${active}:${input.limit}:${wordsId(input.words)}`

  // Every block in the gutter, on the line; the author's dividers give way to
  // the gap the line draws between posts.
  for (const block of blocksOf(doc)) {
    decorations.push(
      Decoration.node(block.from, block.to, {
        class: block.divider ? 'thread-break' : 'thread-block',
      }),
    )
  }

  layout.posts.forEach((post, k) => {
    const spec = post.server === null ? null : input.posts[post.server]
    const next = layout.posts[k + 1]
    // The number, in the gutter, where the post's words begin.
    decorations.push(
      Decoration.widget(post.start, numberDOM(d, k), {
        side: -1,
        key: `num:${k}:${spec?.warn}:${spec?.count}:${layout.posts.length}:${fingerprint}`,
        ignoreSelection: true,
      }),
    )
    // An empty post says what to write.
    if (post.empty) {
      const block = layout.segments[post.segment].blocks.find(
        (b) => b.textStart !== null,
      )
      if (block?.textStart != null) {
        const $at = doc.resolve(block.textStart)
        decorations.push(
          Decoration.node($at.before(), $at.after(), {
            class: 'thread-empty',
            'data-thread-placeholder': input.words.write(k + 1),
          }),
        )
      }
    }
    // Under the post: its foot, then the way to the next one.
    const footKey = `foot:${k}:${fingerprint}:${spec?.count}:${spec?.overBy}:${spec?.media.join()}:${spec?.thumbs.map((t) => `${t.id}=${t.src ?? t.label}`).join()}:${post.whole}:${post.first}:${next?.whole}:${layout.posts.length}:${post.empty}`
    if (next && next.segment === post.segment) {
      decorations.push(
        Decoration.widget(
          next.start,
          (view) => {
            const wrap = document.createElement('div')
            wrap.className = 'thread-between'
            wrap.append(footDOM(view, d, k), suggestDOM(view, d, k + 1))
            return wrap
          },
          {
            side: -2,
            key: `${footKey}:suggest`,
            ignoreSelection: true,
            stopEvent: () => true,
          },
        ),
      )
    } else {
      const end = layout.segments[post.segment].to
      decorations.push(
        Decoration.widget(
          end,
          (view) => {
            const wrap = document.createElement('div')
            wrap.className = 'thread-between'
            wrap.append(footDOM(view, d, k), gapDOM(view, d, k, !next))
            return wrap
          },
          {
            side: -1,
            key: `${footKey}:gap:${!next}`,
            ignoreSelection: true,
            stopEvent: () => true,
          },
        ),
      )
    }
  })

  return DecorationSet.create(doc, decorations)
}

/** The plugin; the editor mounts one per instance. */
export function threadLinePlugin() {
  return new Plugin<LineState>({
    key: threadLineKey,
    state: {
      init: () => EMPTY,
      apply(tr, value, _old, state) {
        const meta = tr.getMeta(threadLineKey) as Meta | undefined
        let next: Omit<LineState, 'decorations' | 'active'> = value
        if (meta?.type === 'set') {
          if (!meta.input) return EMPTY
          next = {
            input: meta.input,
            positions:
              !meta.relocate && sameSplit(value.input, meta.input)
                ? value.positions
                : locate(state.doc, meta.input.posts),
          }
        } else if (meta?.type === 'place') {
          next = { ...value, positions: meta.positions }
        } else if (tr.docChanged && value.input && tr.getMeta(HISTORY_META)) {
          // An undo or a redo: mapping through the reversing edit would pile a
          // move's posts on the edge of its range, and leave a merged post
          // unfound. The words are back where they were, so look again.
          next = { ...value, positions: locate(state.doc, value.input.posts) }
        } else if (tr.docChanged && value.positions.length > 0) {
          next = {
            ...value,
            // `-1`: text typed at the very start of a post belongs to it.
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
        const active = activeOf(state, next)
        if (
          next === value &&
          active === value.active &&
          !tr.docChanged &&
          meta?.type !== 'set'
        ) {
          return value
        }
        const settled = { ...next, active }
        return { ...settled, decorations: decorate(state.doc, settled) }
      },
    },
    props: {
      decorations: (state) => threadLineKey.getState(state)?.decorations,
      handleDrop(view, event) {
        const value = threadLineKey.getState(view.state)
        const files = event.dataTransfer?.files
        if (!value || !drawn(value) || value.input?.locked) return false
        if (!files || files.length === 0) return false
        event.preventDefault()
        const server = serverPostAt(view, value, event)
        // A post the server has not seen yet has no index to upload onto:
        // the page says so, rather than the files vanishing.
        if (server == null) {
          view.dom.dispatchEvent(new CustomEvent(THREAD_DROP_REFUSED_EVENT))
          return true
        }
        view.dom.dispatchEvent(
          new CustomEvent<ThreadDropDetail>(THREAD_DROP_EVENT, {
            detail: { files: Array.from(files), index: server },
          }),
        )
        // Taken: on a thread a file is the post's, never an image block.
        return true
      },
    },
    view(editorView) {
      let reported: number | null | undefined
      // A picture dragged from under one post onto another. Listened for on
      // the way down, ahead of ProseMirror: the feet stop every event inside
      // them reaching it (`stopEvent`), and a drop it did see it would take
      // for text.
      const carrying = (event: DragEvent) => {
        if (!event.dataTransfer?.types.includes(THREAD_FILE_TYPE)) return null
        const value = threadLineKey.getState(editorView.state)
        if (!value || !drawn(value) || value.input?.locked) return null
        return value
      }
      const over = (event: DragEvent) => {
        if (!carrying(event)) return
        event.preventDefault()
        if (event.dataTransfer) event.dataTransfer.dropEffect = 'move'
      }
      const drop = (event: DragEvent) => {
        const value = carrying(event)
        if (!value) return
        event.preventDefault()
        event.stopPropagation()
        const attachmentId = event.dataTransfer?.getData(THREAD_FILE_TYPE)
        if (!attachmentId) return
        const server = serverPostAt(editorView, value, event)
        if (server == null) {
          editorView.dom.dispatchEvent(
            new CustomEvent(THREAD_DROP_REFUSED_EVENT),
          )
          return
        }
        editorView.dom.dispatchEvent(
          new CustomEvent<ThreadMoveDetail>(THREAD_MOVE_EVENT, {
            detail: { attachmentId, index: server },
          }),
        )
      }
      editorView.dom.addEventListener('dragover', over, true)
      editorView.dom.addEventListener('drop', drop, true)
      return {
        destroy() {
          editorView.dom.removeEventListener('dragover', over, true)
          editorView.dom.removeEventListener('drop', drop, true)
        },
        update(view: EditorView) {
          const value = threadLineKey.getState(view.state)
          let current: number | null = null
          if (value && value.active !== null && drawn(value)) {
            const layout = layoutOf(view.state.doc, value.positions)
            current = layout.posts[value.active]?.server ?? null
          }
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

/** The meta on the step that made a length break a divider — see `Meta`. */
export function brokeMeta(index: number): Meta {
  return { type: 'broke', index }
}

/** The meta on a move or a merge: where each of the server's posts now starts. */
export function placeMeta(positions: (number | null)[]): Meta {
  return { type: 'place', positions }
}

/** Hands the plugin its thread (or `null` to clear it), changing no content. */
export function setThreadLine(
  view: EditorView,
  input: ThreadLineInput | null,
  { relocate = false }: { relocate?: boolean } = {},
) {
  view.dispatch(
    view.state.tr
      .setMeta(threadLineKey, { type: 'set', input, relocate } satisfies Meta)
      .setMeta('addToHistory', false),
  )
}

/** The thread as drawn now, for an edit to act on; `null` when none is. */
export function threadLayout(state: EditorState): ThreadLayout | null {
  const value = threadLineKey.getState(state)
  if (!value || !drawn(value)) return null
  return layoutOf(state.doc, value.positions)
}

/** The line's input, for an edit that needs the limit. */
export function threadLineInput(state: EditorState): ThreadLineInput | null {
  return threadLineKey.getState(state)?.input ?? null
}

/** Puts the caret at the start of the server's post `index`, in view. */
export function focusThreadPost(view: EditorView, index: number) {
  const value = threadLineKey.getState(view.state)
  const pos = value?.positions[index]
  if (pos == null) return
  view.dispatch(
    view.state.tr
      .setSelection(TextSelection.create(view.state.doc, pos))
      .scrollIntoView(),
  )
  view.focus()
}
