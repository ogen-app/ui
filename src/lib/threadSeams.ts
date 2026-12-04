/**
 * Where each post of a thread starts in the editor (CON-557, CON-584).
 *
 * The server splits the body and says where each post sits in it — but in
 * code points over the Markdown it was sent, and that Markdown is not always
 * the editor's: a body the assistant or a generated draft wrote arrives in its
 * own dialect and is only normalised the next time the editor saves. Offsets
 * into one string are no map of the other. So a seam is found the way the
 * quality highlights find their spans: by looking for the post's opening words
 * in the editor's own text, in order, each search starting where the last one
 * landed. The server still decides everything else — how many posts, why each
 * ends where it does, and what is wrong with it.
 *
 * Pure, so the hard part is testable without an editor: the ProseMirror plugin
 * (`posts/editor/threadLinePlugin`) flattens the document, asks this module
 * where each post starts, and maps the answers back to document positions.
 */

/** How many characters of a post's opening are looked for. */
export const NEEDLE_CHARS = 48

/** Block-level Markdown a post can open with — none of it is in the text. */
const BLOCK_PREFIX = /^\s*(?:#{1,6}\s+|>\s?|[-*+]\s+|\d+[.)]\s+)/

/**
 * The opening of a post as the editor shows it: its first line, with the
 * Markdown syntax the editor draws rather than types taken out.
 *
 * Lossy on purpose. It only has to be *found*, not reproduced, so it stops at
 * the first line, at most `NEEDLE_CHARS` in, and on a word boundary — an
 * inline construct cut in half reads as text on neither side.
 */
export function seamNeedle(markdown: string): string {
  const firstLine =
    (markdown ?? '').split(/\r?\n/).find((line) => line.trim().length > 0) ?? ''
  const collapsed = plainLine(firstLine)
  if (collapsed.length <= NEEDLE_CHARS) return collapsed
  const cut = collapsed.slice(0, NEEDLE_CHARS)
  const space = cut.lastIndexOf(' ')
  return space > 0 ? cut.slice(0, space) : cut
}

/**
 * The close of a post as the editor shows it: its last words, across lines,
 * cut on a word boundary from the front. What the next post is looked for
 * *after* when the server cut between the two for length
 * (`PostToFind.tailBefore`) — across lines, because a short closing line
 * ("Read more.") is just what a post repeats, and the line before it is what
 * tells the copies apart.
 */
export function seamTail(markdown: string): string {
  const collapsed = (markdown ?? '')
    .split(/\r?\n/)
    .map(plainLine)
    .filter(Boolean)
    .join(' ')
  if (collapsed.length <= NEEDLE_CHARS) return collapsed
  const cut = collapsed.slice(-NEEDLE_CHARS)
  const space = cut.indexOf(' ')
  return space >= 0 ? cut.slice(space + 1) : cut
}

/** One line of Markdown as the editor's text shows it. */
function plainLine(line: string): string {
  const plain = line
    .replace(BLOCK_PREFIX, '')
    // Images first: their alt text is not in the editor's text at all.
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\\([\\`*_{}[\]()#+\-.!>~|])/g, '$1')
    .replace(/(\*\*|__|~~|`)/g, '')
    .replace(/(^|[^\w])[*_](?=\S)|(?<=\S)[*_](?=[^\w]|$)/g, '$1')
  return normalise(plain).trim()
}

/**
 * Lowercased one character at a time, so text and needle are lowercased the
 * same way: a whole string lowercases its last capital sigma to the final form
 * (ς), a single character to σ, and the two would never match.
 */
function lowerEach(text: string): string {
  let out = ''
  for (let i = 0; i < text.length; i++) out += text[i].toLowerCase()
  return out
}

/** Runs of whitespace as one space, so a line break reads like a space. */
function normalise(text: string): string {
  return text.replace(/\s+/g, ' ')
}

/**
 * What a flattened body holds where the author's divider is: a character
 * nobody types (U+2063, the invisible separator), so a divider is a fact the
 * search can see rather than a guess at blank lines.
 */
export const DIVIDER_MARK = '\u2063'

/** One post to find: its opening words, and why the post before it ends. */
export type PostToFind = {
  needle: string
  after: 'start' | 'divider' | 'auto'
  /**
   * The previous post's closing words (`seamTail`), for a post the server cut
   * from it for length: this one is looked for after them, so words both
   * posts say — a repeated call to action, "yes." inside "eyes." — cannot
   * pull its seam back into the post before.
   */
  tailBefore?: string
}

/**
 * Where each post starts in `text`, as an index into it — or `null` for a post
 * whose opening could not be found (edited since the server answered, say).
 *
 * The first post starts at the first character that is neither whitespace nor
 * a divider, whatever it says: there is nothing before it to be confused with.
 * Every other is looked for after the one before it, and inside the stretch
 * its break allows:
 *
 * - after a **divider**, past the next divider — so a phrase the earlier post
 *   also says ("Next step." in both) is never found on the wrong side of it;
 * - after an **auto** break, before the next divider — the server cut inside
 *   the stretch between two of the author's breaks, never across one.
 *
 * And a post only starts at the start of a word — the server cuts between
 * words — and a length-cut post only after the previous post's own closing
 * words, when those can be found.
 *
 * A post that is not found does not move the search, except past its own
 * divider: the next post is still looked for after it.
 */
export function locatePosts(
  text: string,
  posts: PostToFind[],
): (number | null)[] {
  // The text with whitespace collapsed and lowercased, and where each of its
  // characters came from. Lowercasing is done here, character by character,
  // because it can change the length ("İ" lowercases to two), and the map has
  // to stay true to the text it indexes.
  let haystack = ''
  const from: number[] = []
  let inSpace = false
  for (let i = 0; i < text.length; i++) {
    const space = /\s/.test(text[i])
    if (space && inSpace) continue
    inSpace = space
    const out = space ? ' ' : text[i].toLowerCase()
    for (const ch of out) {
      haystack += ch
      from.push(i)
    }
  }

  // Past a run of dividers, and the space between them: the server drops the
  // empty posts two dividers in a row would make.
  const pastDividers = (at: number) => {
    let i = at
    while (
      i < haystack.length &&
      (haystack[i] === DIVIDER_MARK || haystack[i] === ' ')
    ) {
      i++
    }
    return i
  }
  const nextDivider = (at: number) => {
    const i = haystack.indexOf(DIVIDER_MARK, at)
    return i < 0 ? haystack.length : i
  }

  // The first match at or after `from` that starts a word and ends by `end`.
  const wordAt = (wanted: string, from: number, end: number) => {
    let at = haystack.indexOf(wanted, from)
    while (at >= 0 && at + wanted.length <= end) {
      const before = at === 0 ? ' ' : haystack[at - 1]
      if (before === ' ' || before === DIVIDER_MARK) return at
      at = haystack.indexOf(wanted, at + 1)
    }
    return -1
  }

  const found: (number | null)[] = []
  let cursor = 0
  // Where the previous post was found, in the haystack.
  let previous = 0
  posts.forEach(({ needle, after, tailBefore }, i) => {
    if (i === 0) {
      const first = pastDividers(0)
      if (first >= haystack.length) {
        found.push(null)
        return
      }
      found.push(from[first])
      cursor = first + 1
      previous = first
      return
    }
    let start = cursor
    if (after === 'divider') {
      const divider = haystack.indexOf(DIVIDER_MARK, cursor)
      if (divider < 0) {
        found.push(null)
        return
      }
      start = pastDividers(divider)
      // Even unfound, this post owns the divider: the next is looked for past it.
      cursor = start
    }
    // Either way the post ends by the next divider: a divider post's stretch
    // is the one it opens, and a length cut never crosses one.
    const end = nextDivider(start)
    const wanted = lowerEach(needle)
    const tail = after === 'auto' && tailBefore ? lowerEach(tailBefore) : ''
    let at = -1
    if (after === 'auto') {
      // The boundary itself: the previous post's close and this one's
      // opening, side by side. The server cut between two words, so the
      // editor's text holds the two with nothing but space between — a pair
      // that, unlike either half, a post does not say twice.
      if (tail && wanted) {
        const joint = wordAt(`${tail} ${wanted}`, previous, end)
        if (joint >= 0) at = joint + tail.length + 1
      }
      // Failing that (the boundary's words were edited), after the previous
      // post's close where that can still be found.
      if (at < 0 && tail) {
        const closes = haystack.indexOf(tail, previous)
        if (closes >= 0 && closes + tail.length <= end) {
          start = Math.max(start, closes + tail.length)
        }
      }
    }
    if (at < 0 && wanted) at = wordAt(wanted, start, end)
    if (at < 0) {
      found.push(null)
      return
    }
    found.push(from[at])
    cursor = at + 1
    previous = at
  })
  return found
}
