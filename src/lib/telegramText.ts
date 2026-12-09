/**
 * Telegram's half of what `socialText.ts` does for every other network: the
 * editor's Markdown as the HTML Telegram parses (CON-589), and the length
 * Telegram counts it at.
 *
 * Telegram renders formatting, so the API does not flatten a Telegram post —
 * it sends it with `parseMode` HTML through `platforms.TelegramHTML`
 * (`src/domain/platforms/telegram_html.go`). This is the client mirror of
 * that function, rule for rule, for the preview card and the counter: the
 * preview draws the same tags the post goes out with, and the counter measures
 * what subscribers will see, so the gate and the editor never disagree. Per
 * the `src/lib/*` rule the Go code is the source of truth; the golden cases in
 * `telegramText.test.ts` are the same ones `telegram_html_test.go` checks.
 *
 *   **bold** → <b>   *italic* → <i>   ~~strike~~ → <s>   `code` → <code>
 *   ``` block ``` → <pre>   [text](url) → <a href>   > quote → <blockquote>
 *   ||spoiler|| → <tg-spoiler>
 *
 * Telegram has no headings or lists: a heading becomes a bold line, list items
 * start with "• " or "N. ", and a *** divider is dropped. Plain text is
 * escaped, because Telegram rejects the whole post on a stray `<`, `>` or `&`.
 */
import { charCount, markdownToSocialText } from './socialText'

/** Telegram's wire slug. */
export const TELEGRAM = 'telegram'

const RE_HEADING = /^\s{0,3}#{1,6}\s+/
const RE_BLOCKQUOTE = /^\s*>\s?/
const RE_BULLET = /^(\s*)[-*+]\s+/
const RE_ORDERED = /^(\s*)(\d+)[.)]\s+/
const RE_BLANK_RUNS = /\n{3,}/g
const RE_IMAGE = /!\[([^\]]*)\]\([^)]*\)/g
const RE_LINK = /\[([^\]]*)\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g
const RE_CODE = /`([^`]+)`/g
const RE_AUTOLINK = /&lt;((?:https?|mailto):.+?)&gt;/g
const RE_BOLD_ITALIC_STAR = /\*\*\*(.+?)\*\*\*/g
const RE_BOLD_ITALIC_UNDER = /___(.+?)___/g
const RE_BOLD_STAR = /\*\*(.+?)\*\*/g
const RE_BOLD_UNDER = /__(.+?)__/g
const RE_STRIKE = /~~(.+?)~~/g
const RE_SPOILER = /\|\|([^|\s](?:[^|]*[^|\s])?)\|\|/g
const RE_ESCAPED = /\\([!-/:-@[-`{-~])/g

// Placeholders: an escape is held as \u0000<code>\u0000, a piece of finished
// markup as \u0001<index>\u0001. Both bytes are removed from the input first,
// so text can never forge one.
const MASK = '\u0000'
const HOLD = '\u0001'
// The control bytes are the point: nothing a person types contains them.
/* eslint-disable no-control-regex */
const RE_MASKED = /\u0000(\d+)\u0000/g
const RE_HELD = /\u0001(\d+)\u0001/g
const RE_PLACEHOLDER_BYTES = /[\u0000\u0001]/g
/* eslint-enable no-control-regex */

/** Go's `html.EscapeString`: the five characters it escapes, as it does. */
function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/'/g, '&#39;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&#34;')
}

/** A CommonMark thematic break: 3+ of one of `-*_`, spaces allowed between. */
function isRuleLine(t: string): boolean {
  if (t.length < 3) return false
  const c = t[0]
  if (c !== '-' && c !== '*' && c !== '_') return false
  let n = 0
  for (const ch of t) {
    if (ch === c) n++
    else if (ch !== ' ' && ch !== '\t') return false
  }
  return n >= 3
}

function mayHaveBlockMarker(line: string): boolean {
  const t = line.trimStart()
  if (!t) return false
  const c = t[0]
  return '#>-*+'.includes(c) || (c >= '0' && c <= '9')
}

/** Fenced code, followed line by line (CommonMark §4.5), as the Go one does. */
class CodeFence {
  private marker = ''
  private runLen = 0

  /** Whether `line` opens or closes a block, or is content inside one. */
  next(line: string): { delimiter: boolean; code: boolean } {
    const run = fenceRun(line)
    if (run) {
      if (!this.marker) {
        this.marker = run.marker
        this.runLen = run.runLen
        return { delimiter: true, code: false }
      }
      if (
        run.marker === this.marker &&
        run.runLen >= this.runLen &&
        run.onlyWhitespaceAfter
      ) {
        this.marker = ''
        this.runLen = 0
        return { delimiter: true, code: false }
      }
    }
    return { delimiter: false, code: this.marker !== '' }
  }
}

function fenceRun(
  line: string,
): { marker: string; runLen: number; onlyWhitespaceAfter: boolean } | null {
  const t = line.replace(/^[ \t]+/, '')
  if (!t || (t[0] !== '`' && t[0] !== '~')) return null
  const marker = t[0]
  let runLen = 0
  while (runLen < t.length && t[runLen] === marker) runLen++
  if (runLen < 3) return null
  return {
    marker,
    runLen,
    onlyWhitespaceAfter: t.slice(runLen).trim() === '',
  }
}

/** The editor's Markdown as the HTML Telegram receives. */
export function telegramHtml(markdown: string): string {
  if (!markdown.trim()) return ''
  const lines = markdown.replace(/\r\n/g, '\n').split('\n')
  const out: string[] = []
  const fence = new CodeFence()
  let pre: string[] | null = null
  let quote: string[] = []
  const flushQuote = () => {
    if (quote.length > 0) {
      out.push(`<blockquote>${quote.join('\n')}</blockquote>`)
      quote = []
    }
  }

  for (const line of lines) {
    const { delimiter, code } = fence.next(line)
    if (delimiter) {
      if (pre) {
        out.push(`<pre>${pre.join('\n')}</pre>`)
        pre = null
      } else {
        flushQuote()
        pre = []
      }
      continue
    }
    if (code && pre) {
      pre.push(escapeHtml(line))
      continue
    }
    if (isRuleLine(line.trim())) {
      flushQuote()
      continue
    }
    const q = RE_BLOCKQUOTE.exec(line)
    if (q && q[0]) {
      quote.push(inline(line.slice(q[0].length)))
      continue
    }
    flushQuote()
    out.push(blockLine(line))
  }
  if (pre) out.push(`<pre>${pre.join('\n')}</pre>`) // an unclosed fence runs to the end
  flushQuote()

  return out.join('\n').replace(RE_BLANK_RUNS, '\n\n').trim()
}

/** A line outside code and quotes: heading as a bold line, list markers plain. */
function blockLine(line: string): string {
  if (!mayHaveBlockMarker(line)) return inline(line)
  const h = RE_HEADING.exec(line)
  if (h) {
    const body = line.slice(h[0].length).trim()
    return body ? `<b>${inline(body)}</b>` : ''
  }
  const b = RE_BULLET.exec(line)
  if (b) return `${b[1]}• ${inline(line.slice(b[0].length))}`
  const o = RE_ORDERED.exec(line)
  if (o) return `${o[1]}${o[2]}. ${inline(line.slice(o[0].length))}`
  return inline(line)
}

/** One line's inline Markdown as Telegram HTML. */
function inline(input: string): string {
  let s = input.replace(RE_PLACEHOLDER_BYTES, '')
  s = s.replace(
    RE_ESCAPED,
    (_m, ch: string) => `${MASK}${ch.charCodeAt(0)}${MASK}`,
  )
  const held: string[] = []
  const hold = (markup: string) => {
    held.push(markup)
    return `${HOLD}${held.length - 1}${HOLD}`
  }
  s = s.replace(RE_CODE, (_m, body: string) =>
    hold(`<code>${escapeHtml(body)}</code>`),
  )
  s = escapeHtml(s)

  s = s.replace(RE_IMAGE, '$1')
  s = s.replace(RE_LINK, (_m, text: string, href: string) => {
    const open = `<a href="${href.replace(/"/g, '&quot;')}">`
    return text ? `${hold(open)}${text}</a>` : hold(`${open}${href}</a>`)
  })
  s = s.replace(RE_AUTOLINK, (_m, url: string) =>
    hold(`<a href="${url}">${url}</a>`),
  )

  s = s.replace(RE_BOLD_ITALIC_STAR, '<b><i>$1</i></b>')
  s = s.replace(RE_BOLD_ITALIC_UNDER, '<b><i>$1</i></b>')
  s = s.replace(RE_BOLD_STAR, '<b>$1</b>')
  s = s.replace(RE_BOLD_UNDER, '<b>$1</b>')
  s = wrapItalic(s, '*')
  s = wrapItalic(s, '_')
  s = s.replace(RE_STRIKE, '<s>$1</s>')
  s = s.replace(RE_SPOILER, '<tg-spoiler>$1</tg-spoiler>')

  s = s.replace(RE_HELD, (_m, i: string) => held[Number(i)] ?? '')
  return s.replace(RE_MASKED, (_m, code: string) =>
    escapeHtml(String.fromCharCode(Number(code))),
  )
}

const isWord = (c: string | undefined) => !!c && /[A-Za-z0-9_]/.test(c)
const isSpace = (c: string | undefined) =>
  c === ' ' || c === '\t' || c === '\n' || c === '\r'

/** Single-marker emphasis as <i>, with the Go scanner's open/close rules. */
function wrapItalic(s: string, marker: string): string {
  const runes = Array.from(s)
  let out = ''
  for (let i = 0; i < runes.length;) {
    if (runes[i] === marker && canOpen(runes, i, marker)) {
      const j = findClose(runes, i, marker)
      if (j > 0) {
        out += `<i>${runes.slice(i + 1, j).join('')}</i>`
        i = j + 1
        continue
      }
    }
    out += runes[i]
    i++
  }
  return out
}

function canOpen(runes: string[], i: number, marker: string): boolean {
  if (i > 0) {
    const prev = runes[i - 1]
    if (prev === marker || isWord(prev)) return false
  }
  const next = runes[i + 1]
  return next !== undefined && !isSpace(next) && next !== marker
}

function findClose(runes: string[], open: number, marker: string): number {
  for (let j = open + 1; j < runes.length; j++) {
    if (runes[j] !== marker) continue
    if (j === open + 1 || isSpace(runes[j - 1])) return -1
    const follow = runes[j + 1]
    if (follow !== undefined) {
      if (marker === '*' && follow === '*') return -1
      if (marker === '_' && isWord(follow)) return -1
    }
    return j
  }
  return -1
}

const ENTITIES: Record<string, string> = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#34;': '"',
  '&#39;': "'",
}

/**
 * The text subscribers see once Telegram has parsed the HTML: tags dropped,
 * entities one character each, a link its text and not its URL.
 */
export function telegramVisibleText(markdown: string): string {
  return telegramHtml(markdown)
    .replace(/<[^>]*>/g, '')
    .replace(/&(?:amp|lt|gt|quot|#34|#39);/g, (e) => ENTITIES[e] ?? e)
}

/**
 * The published length of a body, as the platform's own limit counts it:
 * Telegram's visible text there, the flattened copy everywhere else. The one
 * measure the counter, the Length check and the preview's notes share, so the
 * three can't disagree with the server's gate (`checkCharLimits`).
 */
export function publishedLength(
  markdown: string,
  zernioId: string | undefined,
): number {
  return zernioId === TELEGRAM
    ? charCount(telegramVisibleText(markdown))
    : charCount(markdownToSocialText(markdown))
}

/**
 * The forum topic a pasted Telegram message link points into:
 * `t.me/c/<chat>/<topic>/<message>` for a private group,
 * `t.me/<name>/<topic>/<message>` for a public one. `null` when the link names
 * no topic — a link to a General-topic message has no middle part.
 */
export function topicFromLink(link: string): number | null {
  const m =
    /(?:^|\/\/|^www\.)t(?:elegram)?\.me\/(?:c\/\d+|[A-Za-z]\w{3,31})\/(?:(\d+)\/)?\d+\/?(\?.*)?$/.exec(
      link.trim(),
    )
  if (!m) return null
  // `/<topic>/<message>`, or the message alone with `?thread=<topic>` — the
  // two forms Telegram's message links take.
  const raw = m[1] ?? new URLSearchParams(m[2] ?? '').get('thread')
  const topic = Number(raw)
  return raw && Number.isSafeInteger(topic) && topic > 0 ? topic : null
}

/**
 * A chat's `@handle`, or `null` for a private one — Zernio gives those its
 * numeric id, or nothing, where a public chat has its username.
 */
export function chatHandle(username: string | undefined): string | null {
  const name = username?.trim().replace(/^@/, '')
  return name && !/^-?\d+$/.test(name) ? `@${name}` : null
}

/** A group or supergroup: the bot is the sender there, not the chat. */
export function isGroupChat(chatType: string | undefined): boolean {
  return chatType === 'group' || chatType === 'supergroup'
}
