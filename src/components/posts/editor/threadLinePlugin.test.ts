import { describe, expect, it } from 'vitest'
import {
  BlockNoteEditor,
  BlockNoteSchema,
  defaultBlockSpecs,
} from '@blocknote/core'
import { EditorState, TextSelection, type Transaction } from 'prosemirror-state'
import type { EditorView } from 'prosemirror-view'
import { seamNeedle } from '@/lib/threadSeams'
import {
  HISTORY_META,
  layoutOf,
  postAt,
  setThreadLine,
  splitPoint,
  threadLayout,
  threadLineKey,
  threadLinePlugin,
  type ThreadLineInput,
  type ThreadLinePost,
} from './threadLinePlugin'
import { breakThreadAt, runThreadAction } from './threadEdits'

/**
 * The thread line on a headless editor (CON-584): which posts are drawn and
 * where, how they follow an edit, and what each control does to the body.
 */

const { image: _image, ...blockSpecs } = defaultBlockSpecs
const schema = BlockNoteSchema.create({ blockSpecs })

function editorWith(markdown: string) {
  const editor = BlockNoteEditor.create({ schema })
  editor.replaceBlocks(
    editor.document,
    editor.tryParseMarkdownToBlocks(markdown),
  )
  const view = {
    state: EditorState.create({
      doc: editor.prosemirrorState.doc,
      plugins: [threadLinePlugin()],
    }),
    dispatch(tr: Transaction) {
      view.state = view.state.apply(tr)
    },
  }
  return view as unknown as EditorView & typeof view
}

function post(text: string, kind: ThreadLinePost['kind']): ThreadLinePost {
  return {
    kind,
    needle: seamNeedle(text),
    count: text.length,
    warn: false,
    overBy: 0,
    media: [],
    thumbs: [],
  }
}

const say = () => ''
const words: ThreadLineInput['words'] = {
  count: say,
  aria: say,
  shownInFeed: '',
  addMedia: '',
  moveUp: '',
  moveDown: '',
  merge: say,
  addHere: '',
  addEnd: '',
  autoBreak: '',
  keepBreak: '',
  over: say,
  splitAfter: say,
  empty: '',
  write: say,
  file: say,
  image: '',
}

function input(posts: ThreadLinePost[], limit = 280): ThreadLineInput {
  return { posts, limit, stale: false, locked: false, words }
}

/** The body as its blocks: each one's type and its text. */
function blocksOf(view: EditorView) {
  const out: string[] = []
  view.state.doc.descendants((node) => {
    if (node.type.name !== 'blockContainer') return true
    const content = node.firstChild!
    out.push(`${content.type.name}:${content.textContent}`)
    return false
  })
  return out
}

/** The text each drawn post opens with. */
function opens(view: EditorView) {
  const layout = threadLayout(view.state)!
  return layout.posts.map((p) =>
    view.state.doc.textBetween(
      p.start,
      Math.min(p.start + 5, view.state.doc.content.size),
      ' ',
    ),
  )
}

describe('threadLinePlugin', () => {
  it('finds the server’s posts, a divider’s and a length cut’s alike', () => {
    const view = editorWith('One here.\n\n***\n\nTwo starts. Three here.')
    setThreadLine(
      view,
      input([
        post('One here.', 'start'),
        post('Two starts.', 'divider'),
        { ...post('Three here.', 'auto'), tailBefore: 'Two starts.' },
      ]),
    )
    const layout = threadLayout(view.state)!
    expect(layout.segments).toHaveLength(2)
    expect(layout.posts.map((p) => [p.server, p.whole, p.first])).toEqual([
      [0, true, true],
      [1, false, true],
      [2, false, false],
    ])
    expect(opens(view)).toEqual(['One h', 'Two s', 'Three'])
  })

  it('draws a post the server has not seen: one the author just broke off', () => {
    const view = editorWith('One.\n\n***\n\nTwo.')
    setThreadLine(view, input([post('One.', 'start'), post('Two.', 'divider')]))
    runThreadAction(view, 'add', 1)
    const layout = threadLayout(view.state)!
    expect(layout.posts).toHaveLength(3)
    expect(layout.posts[2]).toMatchObject({ server: null, empty: true })
    // The caret waits in the new post.
    expect(
      postAt(
        layout.posts.map((p) => p.start),
        view.state.selection.head,
      ),
    ).toBe(2)
  })

  it('keeps a post’s start in front of words typed at its very beginning', () => {
    const view = editorWith('One.\n\n***\n\nTwo.')
    setThreadLine(view, input([post('One.', 'start'), post('Two.', 'divider')]))
    const start = threadLayout(view.state)!.posts[1].start
    view.dispatch(view.state.tr.insertText('New ', start))
    expect(opens(view)[1]).toBe('New T')
  })

  it('finds its posts again after an undo, rather than piling them up', () => {
    const view = editorWith('One.\n\n***\n\nTwo.\n\n***\n\nThree.')
    setThreadLine(
      view,
      input([
        post('One.', 'start'),
        post('Two.', 'divider'),
        post('Three.', 'divider'),
      ]),
    )
    const before = view.state.doc
    runThreadAction(view, 'down', 0)
    // What prosemirror-history's undo does: the old body back, marked as such.
    view.dispatch(
      view.state.tr
        .replaceWith(0, view.state.doc.content.size, before.content)
        .setMeta(HISTORY_META, { redo: false }),
    )
    expect(opens(view)).toEqual(['One.', 'Two.', 'Three'])
    expect(threadLayout(view.state)!.posts.map((p) => p.server)).toEqual([
      0, 1, 2,
    ])
  })

  it('moves a post down with one step, the dividers staying put', () => {
    const view = editorWith('One.\n\n***\n\nTwo.\n\n***\n\nThree.')
    setThreadLine(
      view,
      input([
        post('One.', 'start'),
        post('Two.', 'divider'),
        post('Three.', 'divider'),
      ]),
    )
    runThreadAction(view, 'down', 0)
    expect(blocksOf(view)).toEqual([
      'paragraph:Two.',
      'divider:',
      'paragraph:One.',
      'divider:',
      'paragraph:Three.',
    ])
    expect(opens(view)).toEqual(['Two.', 'One.', 'Three'])
  })

  it('merges a post into the one above by taking its divider away', () => {
    const view = editorWith('One.\n\n***\n\nTwo.\n\n***\n\nThree.')
    setThreadLine(
      view,
      input([
        post('One.', 'start'),
        post('Two.', 'divider'),
        post('Three.', 'divider'),
      ]),
    )
    runThreadAction(view, 'merge', 1)
    expect(blocksOf(view)).toEqual([
      'paragraph:One.',
      'paragraph:Two.',
      'divider:',
      'paragraph:Three.',
    ])
    expect(threadLayout(view.state)!.posts).toHaveLength(2)
  })

  it('keeps a length break: a divider between the halves, no word changed', () => {
    const view = editorWith('Two starts. Three here.')
    setThreadLine(
      view,
      input([
        post('Two starts.', 'start'),
        { ...post('Three here.', 'auto'), tailBefore: 'Two starts.' },
      ]),
    )
    runThreadAction(view, 'keep', 1)
    expect(blocksOf(view)).toEqual([
      'paragraph:Two starts.',
      'divider:',
      'paragraph:Three here.',
    ])
  })

  it('splits a post after its last full sentence that fits', () => {
    const view = editorWith('First one here. Second one here. Third.')
    setThreadLine(view, input([post('First one here.', 'start')], 34))
    runThreadAction(view, 'split', 0)
    expect(blocksOf(view)).toEqual([
      'paragraph:First one here. Second one here.',
      'divider:',
      'paragraph:Third.',
    ])
  })

  it('breaks inside a paragraph with one undoable step', () => {
    const view = editorWith('Alpha beta gamma.')
    setThreadLine(view, input([post('Alpha beta gamma.', 'start')]))
    const pos = threadLayout(view.state)!.posts[0].start + 'Alpha '.length
    const before = view.state.doc
    breakThreadAt(view, pos, -1)
    expect(blocksOf(view)).toEqual([
      'paragraph:Alpha',
      'divider:',
      'paragraph:beta gamma.',
    ])
    expect(view.state.doc.eq(before)).toBe(false)
  })

  it('clears the line when the thread goes', () => {
    const view = editorWith('One.\n\n***\n\nTwo.')
    setThreadLine(view, input([post('One.', 'start'), post('Two.', 'divider')]))
    setThreadLine(view, null)
    expect(threadLayout(view.state)).toBeNull()
    expect(threadLineKey.getState(view.state)?.decorations.find()).toEqual([])
  })

  it('names the post the caret is in', () => {
    const view = editorWith('One.\n\n***\n\nTwo.')
    setThreadLine(view, input([post('One.', 'start'), post('Two.', 'divider')]))
    const start = threadLayout(view.state)!.posts[1].start
    view.dispatch(
      view.state.tr.setSelection(
        TextSelection.create(view.state.doc, start + 1),
      ),
    )
    expect(threadLineKey.getState(view.state)?.active).toBe(1)
  })
})

describe('splitPoint', () => {
  const view = editorWith('One two three. Four five six. Seven eight.')
  const doc = view.state.doc
  const from = 3
  const to = doc.content.size

  it('prefers the end of a sentence', () => {
    expect(splitPoint(doc, from, to, 30)?.words).toBe('Four five six.')
  })

  it('falls back to a space when no sentence fits', () => {
    expect(splitPoint(doc, from, to, 9)?.words).toBe('One two')
  })

  it('counts a link as it publishes: its label and its URL', () => {
    const linked = editorWith(
      'Go [here](https://example.com/abcdefghij) now. Tail words.',
    )
    const d = linked.state.doc
    // "Go here now." is 12 characters on screen but goes out as
    // "Go here (https://example.com/abcdefghij) now.", which is far over 20.
    expect(splitPoint(d, 3, d.content.size, 20)?.words).toBe('Go')
  })

  it('never cuts inside a link’s label, whose URL comes after it', () => {
    const linked = editorWith(
      'Read [the full launch notes](https://example.com/abc) today. More.',
    )
    const d = linked.state.doc
    // "Read the full" fits on screen, but the URL publishes after the whole
    // label: the only safe cut before the link is after "Read".
    expect(splitPoint(d, 3, d.content.size, 20)?.words).toBe('Read')
  })

  it('counts an emoji as one character, as the server does', () => {
    const smiles = editorWith('Hi 😀😀😀. Next words here.')
    const d = smiles.state.doc
    // Seven characters to the full stop; as UTF-16 it would be ten.
    expect(splitPoint(d, 3, d.content.size, 9)?.words).toBe('Hi 😀😀😀.')
  })

  it('has nothing to offer when the first word does not fit', () => {
    expect(splitPoint(doc, from, to, 2)).toBeNull()
  })
})

describe('layoutOf', () => {
  it('reads segments off the author’s dividers, two in a row making one gap', () => {
    const view = editorWith('One.\n\n***\n\n***\n\nTwo.')
    const layout = layoutOf(view.state.doc, [])
    expect(layout.segments).toHaveLength(2)
    expect(layout.posts.map((p) => p.server)).toEqual([null, null])
  })
})
