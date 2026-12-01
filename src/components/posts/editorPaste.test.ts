import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { BlockNoteEditor } from '@blocknote/core'

/**
 * CON-545: pasting formatted text threw "Can not convert … to a Fragment"
 * because two copies of prosemirror-model were installed. prosemirror-view
 * parsed the clipboard with one and BlockNote's schema belonged to the other.
 * The `overrides` in pnpm-workspace.yaml keep one copy. A raw paste is
 * prosemirror-view's own clipboard parse, the path that threw, so these fail
 * again if a second copy comes back.
 */
const CLIPBOARDS = {
  'Google Docs':
    '<meta charset="utf-8"><b style="font-weight:normal;" id="docs-internal-guid-1"><p dir="ltr"><span>Every beehive</span></p><br><p dir="ltr"><span>is a micro-nation.</span></p></b>',
  'a web page':
    '<div><div><h2>Beekeeping</h2><p>Kept <a href="https://example.com">90%</a> of their hives.</p></div></div>',
}

describe('pasting formatted text into the post editor', () => {
  let editor: BlockNoteEditor | null = null

  // jsdom has no ClipboardEvent, and prosemirror-view's pasteHTML makes one.
  beforeEach(() => {
    vi.stubGlobal('ClipboardEvent', class extends Event {})
    editor = BlockNoteEditor.create()
    editor.mount(document.createElement('div'))
  })

  afterEach(() => {
    editor?.unmount()
    editor = null
    vi.unstubAllGlobals()
  })

  it.each(Object.entries(CLIPBOARDS))(
    'inserts what %s puts on the clipboard',
    (_, html) => {
      editor!.pasteHTML(html, true)
      const text = editor!.prosemirrorState.doc.textContent
      expect(text).toMatch(/micro-nation|of their hives/)
    },
  )
})
