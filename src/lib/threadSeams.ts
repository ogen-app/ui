/**
 * Where each post of a thread starts in the editor (CON-557).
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
 * (`posts/editor/threadSeamPlugin`) flattens the document, asks this module
 * where each post starts, and maps the answers back to document positions.
 */

/** How many characters of a post's opening are looked for. */
const NEEDLE_CHARS = 48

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
  const plain = firstLine
    .replace(BLOCK_PREFIX, '')
    // Images first: their alt text is not in the editor's text at all.
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\\([\\`*_{}[\]()#+\-.!>~|])/g, '$1')
    .replace(/(\*\*|__|~~|`)/g, '')
    .replace(/(^|[^\w])[*_](?=\S)|(?<=\S)[*_](?=[^\w]|$)/g, '$1')
  const collapsed = normalise(plain).trim()
  if (collapsed.length <= NEEDLE_CHARS) return collapsed
  const cut = collapsed.slice(0, NEEDLE_CHARS)
  const space = cut.lastIndexOf(' ')
  return space > 0 ? cut.slice(0, space) : cut
}

/** Runs of whitespace as one space, so a line break reads like a space. */
function normalise(text: string): string {
  return text.replace(/\s+/g, ' ')
}

/**
 * Where each post starts in `text`, as an index into it — or `null` for a post
 * whose opening could not be found (edited since the server answered, say).
 *
 * The first post starts at the first character that is not whitespace,
 * whatever it says: there is nothing before it to be confused with. Every
 * other is looked for after the one before it, so a phrase that recurs is
 * found in the right post, and a post that was not found does not move the
 * search — the next one is still looked for after the last one that was.
 */
export function locatePosts(
  text: string,
  needles: string[],
): (number | null)[] {
  // The text with whitespace collapsed, and where each character came from.
  let flat = ''
  const from: number[] = []
  let inSpace = false
  for (let i = 0; i < text.length; i++) {
    const space = /\s/.test(text[i])
    if (space && inSpace) continue
    inSpace = space
    flat += space ? ' ' : text[i]
    from.push(i)
  }
  const haystack = flat.toLowerCase()

  const found: (number | null)[] = []
  let cursor = 0
  needles.forEach((needle, i) => {
    if (i === 0) {
      const first = text.search(/\S/)
      found.push(first < 0 ? null : first)
      if (first >= 0) cursor = from.indexOf(first) + 1
      return
    }
    const wanted = needle.toLowerCase()
    if (!wanted) {
      found.push(null)
      return
    }
    const at = haystack.indexOf(wanted, cursor)
    if (at < 0) {
      found.push(null)
      return
    }
    found.push(from[at])
    cursor = at + 1
  })
  return found
}
