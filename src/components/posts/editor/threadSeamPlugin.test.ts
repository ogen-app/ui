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
  postAt,
  setThreadSeams,
  THREAD_DROP_EVENT,
  type ThreadDropDetail,
  threadSeamKey,
  threadSeamPlugin,
  type ThreadSeamSpec,
} from './threadSeamPlugin'
import { breakThreadAt } from './threadBreak'

/**
 * The seams on a headless editor (CON-557): where they land, how they follow
 * an edit, and what "Break here myself" does to the body.
 */

const { image: _image, ...blockSpecs } = defaultBlockSpecs
const schema = BlockNoteSchema.create({ blockSpecs })

/**
 * The post editor's document holding `markdown`, under a state with the seam
 * plugin and a stand-in for the view: what `setThreadSeams` and
 * `breakThreadAt` need is `state` and `dispatch`, and the plugin's own view
 * only reports to the page.
 */
function editorWith(markdown: string) {
  const editor = BlockNoteEditor.create({ schema })
  editor.replaceBlocks(
    editor.document,
    editor.tryParseMarkdownToBlocks(markdown),
  )
  const view = {
    state: EditorState.create({
      doc: editor.prosemirrorState.doc,
      plugins: [threadSeamPlugin()],
    }),
    dispatch(tr: Transaction) {
      view.state = view.state.apply(tr)
    },
  }
  return { editor, view: view as unknown as EditorView & typeof view }
}

/** The body as its blocks: each one's type and its text. */
function blocksOf({ view }: ReturnType<typeof editorWith>) {
  const out: string[] = []
  view.state.doc.descendants((node) => {
    if (node.type.name !== 'blockContainer') return true
    const content = node.firstChild!
    out.push(`${content.type.name}:${content.textContent}`)
    return false
  })
  return out
}

function seam(
  markdown: string,
  kind: ThreadSeamSpec['kind'],
  i: number,
): ThreadSeamSpec {
  return {
    label: `Post ${i + 1}`,
    aria: `Post ${i + 1}`,
    warn: false,
    kind,
    needle: seamNeedle(markdown),
  }
}

/** The document position of a phrase's first character. */
function posOf({ view }: ReturnType<typeof editorWith>, phrase: string) {
  let found = -1
  view.state.doc.descendants((node, at) => {
    if (found >= 0 || !node.isText) return true
    const i = node.text!.indexOf(phrase)
    if (i >= 0) found = at + i
    return true
  })
  return found
}

const THREAD = [
  'We shipped five things.',
  'Scheduled threads. Write one post.',
  'Alt text on every image.',
]

function threaded() {
  const editor = editorWith(THREAD.join('\n\n***\n\n'))
  const { view } = editor
  setThreadSeams(view, {
    seams: [
      seam(THREAD[0], 'start', 0),
      seam(THREAD[1], 'divider', 1),
      seam(THREAD[2], 'divider', 2),
    ],
    stale: false,
    locked: false,
    breakLabel: 'Break here myself',
  })
  return { editor, view }
}

describe('threadSeamPlugin', () => {
  it('puts a seam where each post starts', () => {
    const { editor, view } = threaded()
    const { positions } = threadSeamKey.getState(view.state)!
    expect(positions).toEqual([
      posOf(editor, 'We shipped'),
      posOf(editor, 'Scheduled'),
      posOf(editor, 'Alt text'),
    ])
  })

  it('turns the dividers into the seams’ rules', () => {
    const { view } = threaded()
    const rules = threadSeamKey
      .getState(view.state)!
      .decorations.find()
      .filter(
        (d) =>
          (d as unknown as { type: { attrs?: { class?: string } } }).type.attrs
            ?.class === 'thread-seam-rule',
      )
    expect(rules).toHaveLength(2)
  })

  it('carries the seams through an edit rather than looking again', () => {
    const { editor, view } = threaded()
    const before = threadSeamKey.getState(view.state)!.positions
    view.dispatch(view.state.tr.insertText('Big news: ', posOf(editor, 'We')))
    const after = threadSeamKey.getState(view.state)!.positions
    // Typed at the very start of post 1: its seam stays in front of it.
    expect(after[0]).toBe(before[0])
    expect(after[1]).toBe((before[1] as number) + 'Big news: '.length)
  })

  it('keeps the carried seams when only the answer’s freshness changes', () => {
    // The author rewrote post 2's opening: its seam was carried through the
    // edit, and the page's stale re-send of the same split must not go looking
    // for the old words.
    const { editor, view } = threaded()
    const at = posOf(editor, 'Scheduled')
    view.dispatch(
      view.state.tr.insertText('Planned', at, at + 'Scheduled'.length),
    )
    const carried = threadSeamKey.getState(view.state)!.positions
    setThreadSeams(view, {
      ...threadSeamKey.getState(view.state)!.input!,
      stale: true,
    })
    expect(threadSeamKey.getState(view.state)!.positions).toEqual(carried)
    expect(carried[1]).toBe(at)
  })

  it('looks again when asked to, for a body replaced from outside', () => {
    const { view } = threaded()
    const input = threadSeamKey.getState(view.state)!.input!
    // Everything replaced: the carried positions are meaningless now.
    view.dispatch(view.state.tr.delete(1, view.state.doc.content.size - 1))
    setThreadSeams(view, input, { relocate: true })
    expect(threadSeamKey.getState(view.state)!.positions.slice(1)).toEqual([
      null,
      null,
    ])
  })

  it('knows which post holds the caret', () => {
    const { editor, view } = threaded()
    view.dispatch(
      view.state.tr.setSelection(
        TextSelection.create(view.state.doc, posOf(editor, 'Write one')),
      ),
    )
    expect(threadSeamKey.getState(view.state)!.current).toBe(1)
  })

  it('draws nothing for a thread of one post', () => {
    const { view } = editorWith('Just one.')
    setThreadSeams(view, {
      seams: [seam('Just one.', 'start', 0)],
      stale: false,
      locked: false,
      breakLabel: 'Break here myself',
    })
    expect(threadSeamKey.getState(view.state)!.decorations.find()).toEqual([])
  })

  it('leaves out a post it cannot find', () => {
    const { view } = editorWith('One.\n\nTwo.')
    setThreadSeams(view, {
      seams: [seam('One.', 'start', 0), seam('Gone since.', 'auto', 1)],
      stale: false,
      locked: false,
      breakLabel: 'Break here myself',
    })
    expect(threadSeamKey.getState(view.state)!.positions[1]).toBeNull()
  })
})

describe('a file dropped on a post', () => {
  function drop(
    locked: boolean,
    at: (editor: ReturnType<typeof editorWith>) => number,
  ) {
    const editor = editorWith(THREAD.join('\n\n***\n\n'))
    const { view } = editor
    setThreadSeams(view, {
      seams: THREAD.map((text, i) =>
        seam(text, i === 0 ? 'start' : 'divider', i),
      ),
      stale: false,
      locked,
      breakLabel: 'Break here myself',
    })
    const dom = document.createElement('div')
    const heard: ThreadDropDetail[] = []
    dom.addEventListener(THREAD_DROP_EVENT, (e) =>
      heard.push((e as CustomEvent<ThreadDropDetail>).detail),
    )
    const file = new File(['x'], 'a.png', { type: 'image/png' })
    const event = {
      dataTransfer: { files: [file] },
      clientX: 0,
      clientY: 0,
      preventDefault: () => {},
    } as unknown as DragEvent
    const fakeView = Object.assign(view, {
      dom,
      posAtCoords: () => ({ pos: at(editor), inside: -1 }),
    })
    const plugin = view.state.plugins.find((p) => p.spec.key === threadSeamKey)!
    const taken = plugin.props.handleDrop!.call(
      plugin,
      fakeView,
      event,
      view.state.doc.slice(0, 0),
      false,
    )
    return { taken, heard, file }
  }

  it('reports the post it landed on, by index', () => {
    const { taken, heard, file } = drop(false, (e) => posOf(e, 'Write one'))
    expect(taken).toBe(true)
    expect(heard).toEqual([{ files: [file], index: 1 }])
  })

  it('leaves a locked post alone', () => {
    const { taken, heard } = drop(true, (e) => posOf(e, 'Write one'))
    expect(taken).toBe(false)
    expect(heard).toEqual([])
  })
})

describe('postAt', () => {
  it('names the last post starting at or before a position', () => {
    expect(postAt([1, 10, 20], 0)).toBe(0)
    expect(postAt([1, 10, 20], 10)).toBe(1)
    expect(postAt([1, null, 20], 15)).toBe(0)
    expect(postAt([1, 10, 20], 99)).toBe(2)
  })
})

describe('breakThreadAt', () => {
  it('draws a seam it made real as a divider, and undo brings it back', () => {
    const editor = editorWith('First sentence here. Second sentence starts.')
    const { view } = editor
    setThreadSeams(view, {
      seams: [
        seam('First sentence here.', 'start', 0),
        seam('Second sentence starts.', 'auto', 1),
      ],
      stale: false,
      locked: false,
      breakLabel: 'Break here myself',
    })
    const kinds = () =>
      threadSeamKey
        .getState(view.state)!
        .decorations.find()
        .map((d) => (d.spec as { key?: string }).key)
        .filter(Boolean)
        .map((key) => key!.split(':')[2])

    const dispatch = view.dispatch.bind(view)
    let last!: Transaction
    view.dispatch = (tr: Transaction) => {
      last = tr
      dispatch(tr)
    }
    breakThreadAt(view, posOf(editor, 'Second'), 1)

    // Still a boundary — a drop or a preview click finds post 2 — at the
    // start of the new block, drawn as a divider with no second button.
    expect(threadSeamKey.getState(view.state)!.positions[1]).toBe(
      posOf(editor, 'Second'),
    )
    expect(kinds()).toEqual(['start', 'divider'])

    // Undo, as the history plugin does it: the inverted steps, last first.
    const undo = view.state.tr
    for (let i = last.steps.length - 1; i >= 0; i--) {
      undo.step(last.steps[i].invert(last.docs[i]))
    }
    view.dispatch(undo)
    expect(blocksOf(editor)).toEqual([
      'paragraph:First sentence here. Second sentence starts.',
    ])
    expect(threadSeamKey.getState(view.state)!.positions[1]).not.toBeNull()
    expect(kinds()).toEqual(['start', 'auto'])
  })

  it('splits a paragraph at a length break, keeping every word', () => {
    const editor = editorWith('First sentence here. Second sentence starts.')
    breakThreadAt(editor.view, posOf(editor, 'Second'), 1)
    expect(blocksOf(editor)).toEqual([
      'paragraph:First sentence here.',
      'divider:',
      'paragraph:Second sentence starts.',
    ])
  })

  it('puts a divider in front of a block at a block break', () => {
    const editor = editorWith('One.\n\nTwo.')
    breakThreadAt(editor.view, posOf(editor, 'Two'), 1)
    expect(blocksOf(editor)).toEqual([
      'paragraph:One.',
      'divider:',
      'paragraph:Two.',
    ])
  })
})
