import type { TFunction } from 'i18next'
import { counted, formatNumber } from '@/lib/intl'
import type { OriginalDiff, OriginalChange } from '@/services/api/posts'

/**
 * The behind notice's sentence (4.1-B, CON-674): who edited the original and
 * when, what changed in it, and which post still says the old thing — "You
 * edited the LinkedIn post on 12 Dec: the second paragraph is new. This X
 * thread still says the old thing."
 */

/** The paragraphs named in words; past the fifth, by number. */
const ORDINALS = ['first', 'second', 'third', 'fourth', 'fifth'] as const

/**
 * The types a post can be said to be in words, by slug: "This X thread",
 * "This Instagram carousel". Any other is "This X post".
 */
const TYPE_WORDS = [
  'thread',
  'carousel',
  'text-post',
  'image-post',
  'link-post',
  'video',
  'reel',
  'short',
  'story',
  'album',
  'article',
] as const

/**
 * What changed, as the clause after the colon — `null` when it can't say:
 * nothing to go on, or a single run with no paragraph (a text too long to
 * compare by lines).
 */
export function whatChanged(
  t: TFunction,
  changes: readonly OriginalChange[],
): string | null {
  if (changes.length === 0) return null
  if (changes.length > 1)
    return t('posts.adaptations.behind.what.many', counted(changes.length))
  const [change] = changes
  if (change.after.length === 0)
    return t('posts.adaptations.behind.what.removed')
  if (change.paragraph === null) return null
  const kind = change.before.length === 0 ? 'added' : 'changed'
  const ordinal = ORDINALS[change.paragraph - 1]
  return ordinal
    ? t(`posts.adaptations.behind.what.${kind}`, {
        ordinal: t(`posts.adaptations.behind.ordinal.${ordinal}`),
      })
    : t(`posts.adaptations.behind.what.${kind}At`, {
        n: formatNumber(change.paragraph),
      })
}

/** "This X thread": the adaptation by its own platform and type. */
export function thisPost(t: TFunction, platform: string, type: string): string {
  const word = (TYPE_WORDS as readonly string[]).includes(type)
    ? (type as (typeof TYPE_WORDS)[number])
    : 'post'
  return t(`posts.adaptations.behind.this.${word}`, { platform })
}

/**
 * The whole sentence. "You" where the signed-in member made the change, their
 * name where a teammate did, and the post itself where nobody is known; the
 * clause about what changed is left out, colon and all, while the diff is
 * loading or when it failed.
 */
export function behindBody(
  t: TFunction,
  {
    diff,
    meId,
    platform,
    date,
    self,
  }: {
    /** The original's diff, or nothing until it has loaded. */
    diff: OriginalDiff | undefined
    meId: string | undefined
    /** The original's platform: "LinkedIn". */
    platform: string
    date: string
    /** `thisPost` of the adaptation. */
    self: string
  },
): string {
  const what = diff ? whatChanged(t, diff.changes) : null
  const by = diff?.changed_by ?? null
  const values = { platform, date, what, this: self, name: by?.name }
  const who = !by ? 'Nobody' : by.id === meId ? 'You' : 'Member'
  return what
    ? t(`posts.adaptations.behind.body${who}What`, values)
    : t(`posts.adaptations.behind.body${who}`, values)
}
