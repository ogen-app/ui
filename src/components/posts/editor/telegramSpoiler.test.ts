import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { BlockNoteEditor } from '@blocknote/core'
import { telegramHtml } from '@/lib/telegramText'
import { wrapSpoiler } from '@/lib/telegramPost'

/**
 * The spoiler button writes `||text||` as plain text, and the body is saved
 * as BlockNote's Markdown. If the serializer escaped the bars (`\|\|`) the
 * server would send them as literal characters instead of a spoiler, so the
 * round trip is pinned here.
 */
describe('a spoiler in the post editor', () => {
  let editor: BlockNoteEditor | null = null

  beforeEach(() => {
    editor = BlockNoteEditor.create()
    editor.mount(document.createElement('div'))
  })

  afterEach(() => {
    editor?.unmount()
    editor = null
  })

  it.each([
    'The ending: ||they all lived||.',
    '||Spoiler first|| and then the rest',
    'Two ||one|| and ||two|| spoilers',
  ])('keeps the bars unescaped in %j', async (text) => {
    const blocks = await editor!.tryParseMarkdownToBlocks(text)
    editor!.replaceBlocks(editor!.document, blocks)
    const markdown = await editor!.blocksToMarkdownLossy(editor!.document)
    expect(markdown.trim()).toBe(text)
    expect(telegramHtml(markdown)).toContain('<tg-spoiler>')
  })
})

describe('wrapSpoiler', () => {
  it('wraps the selection', () => {
    expect(wrapSpoiler('secret')).toBe('||secret||')
  })
  it('keeps the edge spaces outside the bars', () => {
    expect(wrapSpoiler(' secret ')).toBe(' ||secret|| ')
  })
  it('leaves blank text as it is', () => {
    expect(wrapSpoiler('  ')).toBe('  ')
  })
  it('wraps each line of a selection on its own', () => {
    expect(wrapSpoiler('first\n\nsecond ')).toBe('||first||\n\n||second|| ')
  })
})
