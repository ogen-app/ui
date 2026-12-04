import { NEEDLE_CHARS, seamNeedle } from '@/lib/threadSeams'
import type { ThreadPlan } from '@/lib/threadSequence'

/**
 * Which post each file of a thread belongs to, kept by the post's words
 * rather than its number (CON-584).
 *
 * A file is stored against an index (`segment_index`), and every edit the
 * thread line makes — a move, a merge, a post added or split off above it,
 * and the undo of any of them — renumbers the posts after it. Rewriting the
 * index at the moment of the edit cannot keep up: two edits before the server
 * answers, or one undone, leave files on the wrong post. So each file
 * remembers the opening words of the post it is on, and every fresh split the
 * server returns is the moment to put it back on that post:
 *
 * - the post that still opens with those words, wherever it now is;
 * - failing that, the post whose words contain them — the one it was merged
 *   into;
 * - failing both (the opening was rewritten), the file stays where it is and
 *   remembers its new post instead.
 */

/** Attachment id → the opening words of the post it belongs to. */
export type FileHomes = Map<string, string>

export type FileMove = { id: string; to: number }

const normal = (text: string) => text.toLowerCase().replace(/\s+/g, ' ').trim()

/**
 * The moves that put each file back on its own post, and what every file
 * remembers after them. A file seen for the first time is where it belongs.
 */
export function followFiles<T extends { id: string }>(
  plan: ThreadPlan<T>,
  homes: FileHomes,
): { moves: FileMove[]; homes: FileHomes } {
  const keys = plan.posts.map((p) => normal(seamNeedle(p.source)))
  const bodies = plan.posts.map((p) => normal(p.text))
  const next: FileHomes = new Map()
  const moves: FileMove[] = []

  plan.posts.forEach((post, i) => {
    for (const a of post.attachments) {
      const home = homes.get(a.id)
      if (!home) {
        next.set(a.id, keys[i])
        continue
      }
      // Posts that open with its words, else the ones that contain them as a
      // phrase of their own — a merge — never inside other words.
      let found = matches(keys, (k) => k === home)
      const merged = found.length === 0
      if (merged) {
        const phrase = asPhrase(home)
        found = matches(bodies, (b) => phrase.test(b))
      }
      // Its words were rewritten: it stays, and its post is its home now.
      if (found.length === 0) {
        next.set(a.id, keys[i])
        continue
      }
      // Already on its post. One it was merged into keeps the home it
      // remembers, so undoing the merge takes it back.
      if (found.includes(i)) {
        next.set(a.id, merged ? home : keys[i])
        continue
      }
      // Any of several: two posts that open alike are no address. It stays,
      // and keeps its home, so an undo still finds it where it belongs.
      if (found.length > 1) {
        next.set(a.id, home)
        continue
      }
      moves.push({ id: a.id, to: found[0] })
      next.set(a.id, home)
    }
  })
  return { moves, homes: next }
}

/**
 * `words` as a phrase of its own: starting at a word's edge, and ending at one
 * too unless the opening was cut at the needle's length — text without spaces
 * (Chinese, say) is cut mid-run, and its next character is no edge.
 */
function asPhrase(words: string): RegExp {
  const escaped = words.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const end = words.length >= NEEDLE_CHARS ? '' : '(?=$|[^\\p{L}\\p{N}])'
  return new RegExp(`(?:^|[^\\p{L}\\p{N}])${escaped}${end}`, 'u')
}

/** The indexes of the items that pass. */
function matches(items: string[], test: (item: string) => boolean): number[] {
  return items.flatMap((item, j) => (test(item) ? [j] : []))
}

/** What a file put on post `index` by hand remembers. */
export function homeOf<T>(plan: ThreadPlan<T>, index: number): string | null {
  const post = plan.posts[index]
  return post ? normal(seamNeedle(post.source)) : null
}
