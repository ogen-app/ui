import { afterEach, describe, expect, it } from 'vitest'
import { clearFlagOverrides, setFlagOverride } from '@/config/flagOverrides'
import { markdownToSocialText } from './socialText'
import {
  publishedLength,
  telegramHtml,
  telegramVisibleText,
  topicFromLink,
} from './telegramText'

// The same cases as `src/domain/platforms/telegram_html_test.go` in ogen: the
// preview draws what the API sends only while the two agree.
describe('telegramHtml', () => {
  const cases: [string, string, string][] = [
    ['empty', '  ', ''],
    ['plain', 'Hello there', 'Hello there'],
    ['escapes plain text', 'a < b && c > d', 'a &lt; b &amp;&amp; c &gt; d'],
    [
      'bold italic strike',
      '**bold**, *italic*, _also_ and ~~gone~~',
      '<b>bold</b>, <i>italic</i>, <i>also</i> and <s>gone</s>',
    ],
    ['bold italic', '***both***', '<b><i>both</i></b>'],
    [
      'link',
      'Notes: [changelog](https://getogen.com/changelog?a=1&b=2)',
      'Notes: <a href="https://getogen.com/changelog?a=1&amp;b=2">changelog</a>',
    ],
    [
      'autolink',
      '<https://t.me/ogen>',
      '<a href="https://t.me/ogen">https://t.me/ogen</a>',
    ],
    [
      'inline code keeps markup literal',
      'run `a **b** <c>`',
      'run <code>a **b** &lt;c&gt;</code>',
    ],
    ['escaped marker', '2 \\* 3 = 6', '2 * 3 = 6'],
    [
      'spoiler',
      'Spoiler: ||Telegram is next||.',
      'Spoiler: <tg-spoiler>Telegram is next</tg-spoiler>.',
    ],
    ['logical or is not a spoiler', 'a || b', 'a || b'],
    ['heading', '## What changed', '<b>What changed</b>'],
    ['lists', '- one\n* two\n1. first', '• one\n• two\n1. first'],
    [
      'quote block',
      '> first\n> **second**\nafter',
      '<blockquote>first\n<b>second</b></blockquote>\nafter',
    ],
    [
      'code fence',
      '```go\nif a < b {}\n```\ndone',
      '<pre>if a &lt; b {}</pre>\ndone',
    ],
    ['divider dropped', 'one\n\n***\n\ntwo', 'one\n\ntwo'],
    ['image keeps alt', '![chart](https://x/y.png)', 'chart'],
    [
      'emphasis leaves a link target alone',
      '[docs](https://example.com/__release__)',
      '<a href="https://example.com/__release__">docs</a>',
    ],
    [
      'a link label is still formatted',
      '[**docs**](https://example.com/a_b_c)',
      '<a href="https://example.com/a_b_c"><b>docs</b></a>',
    ],
    [
      'autolink keeps underscores',
      '<https://example.com/__x__>',
      '<a href="https://example.com/__x__">https://example.com/__x__</a>',
    ],
    ['forged placeholder bytes are dropped', 'a\u00010\u0001b', 'a0b'],
  ]
  it.each(cases)('%s', (_name, input, want) => {
    expect(telegramHtml(input)).toBe(want)
  })
})

describe('telegram length', () => {
  it('counts what subscribers see', () => {
    expect(telegramVisibleText('**bold**')).toBe('bold')
    expect(publishedLength('**bold**', 'telegram')).toBe(4)
    // A link counts its text, not its URL — unlike the flattened networks.
    expect(
      publishedLength('[changelog](https://example.com)', 'telegram'),
    ).toBe(9)
    expect(
      publishedLength('[changelog](https://example.com)', 'linkedin'),
    ).toBe('changelog (https://example.com)'.length)
    expect(publishedLength('a < b', 'telegram')).toBe(5)
    expect(publishedLength('||hidden||', 'telegram')).toBe(6)
    expect(publishedLength('- one', 'telegram')).toBe(5)
  })

  describe('spoiler bars everywhere else', () => {
    afterEach(() => clearFlagOverrides())

    it('drops them once Telegram is on', () => {
      setFlagOverride('telegram', true)
      expect(markdownToSocialText('Spoiler: ||Telegram is next||')).toBe(
        'Spoiler: Telegram is next',
      )
      expect(markdownToSocialText('a || b')).toBe('a || b')
    })

    it('keeps them while the flag is off, as before', () => {
      setFlagOverride('telegram', false)
      expect(markdownToSocialText('Spoiler: ||Telegram is next||')).toBe(
        'Spoiler: ||Telegram is next||',
      )
    })
  })
})

describe('topicFromLink', () => {
  it.each([
    ['https://t.me/c/1987654321/31/1402', 31],
    ['t.me/c/1987654321/31/1402', 31],
    ['https://t.me/ogen_beta/12/88', 12],
    ['https://t.me/ogen_beta/456?thread=78', 78],
    ['https://t.me/c/1987654321/1402?thread=31', 31],
    ['https://t.me/ogen_beta/456?single', null],
    ['https://t.me/c/1987654321/1402', null], // General: no topic part
    ['https://example.com/c/1/2/3', null],
    ['not a link', null],
  ])('%s → %s', (link, want) => {
    expect(topicFromLink(link)).toBe(want)
  })
})
