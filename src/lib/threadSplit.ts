import { ApiError } from '@/services/api/errors'
import { SEQUENCE_SLUG } from '@/lib/threadSequence'

/**
 * "Split into a thread" (CON-558): when a long post on X or Threads is offered
 * the split, and where a duplicate can land as one.
 *
 * The split itself is the server's (`splitThread`, `clonePost`, CON-555) — this
 * module only decides what to offer, off facts the editor already holds, so
 * the offer, the Checks row and the duplicate menu read one answer.
 */
export type SplitOffer =
  /** The split is offered, and the preview says what it makes. */
  | {
      state: 'split'
      length: number
      limit: number
      /** How many posts the split makes; `null` until the preview answers. */
      posts: number | null
    }
  /** Too long for one thread: only the assistant's rewrite can fit it. */
  | { state: 'rewriteOnly'; length: number; limit: number; max: number }

export type SplitOfferInput = {
  /** The post is scheduled or published, so its words are locked. */
  locked: boolean
  /** The post already publishes as a chain. */
  sequence: boolean
  /**
   * The type the post stores. An automatic post (`''`) is left out: Auto
   * already lands on Thread when the body is too long for a single post and
   * the campaign offers one, and the server refuses to split a post with no
   * type (`no_post_type`).
   */
  storedType: string
  /** The platform has a type that publishes as a chain (the rule's `segmented`). */
  threadAvailable: boolean
  /** The body's published length, flattened as the Length check counts it. */
  length: number
  /** The single post's ceiling; `null` for none, `undefined` while loading. */
  limit: number | null | undefined
  /** The server's split of the body, from the thread preview. */
  preview: { posts: number; max: number } | undefined
  /**
   * The cap a split of this body was refused against (`thread_too_long`). It
   * outranks the preview, which is advice; the refusal is the server's word.
   */
  refusedMax: number | null
}

/** The offer to make, or `null` when there is none. */
export function splitOffer(input: SplitOfferInput): SplitOffer | null {
  const { length, limit, preview, refusedMax } = input
  if (input.locked || input.sequence || !input.threadAvailable) return null
  if (!input.storedType) return null
  if (limit === null || limit === undefined || length <= limit) return null

  if (refusedMax !== null) {
    return { state: 'rewriteOnly', length, limit, max: refusedMax }
  }
  if (preview && preview.posts > preview.max) {
    return { state: 'rewriteOnly', length, limit, max: preview.max }
  }
  return { state: 'split', length, limit, posts: preview?.posts ?? null }
}

/**
 * The most posts a thread holds when a refusal forgot to say: Harbor's default
 * `max_thread_segments`. The server always sends `max_posts`; this only keeps
 * a malformed body from reading "more than 0 posts".
 */
const DEFAULT_MAX_POSTS = 25

/** A `thread_too_long`'s `max_posts`, or the default where it is missing. */
export function threadCap(max: unknown): number {
  return typeof max === 'number' && max > 0 ? max : DEFAULT_MAX_POSTS
}

/** The cap a `thread_too_long` refusal named, or `null` for any other error. */
export function refusedThreadCap(error: unknown): number | null {
  if (!(error instanceof ApiError) || error.code !== 'thread_too_long') {
    return null
  }
  return threadCap(error.body?.max_posts)
}

/** One platform a post can be duplicated onto, and how. */
export type DuplicateTarget = {
  platformId: string
  /**
   * The type the copy becomes there (`copyType`): `thread`, the original's,
   * or the platform's fallback — `''` only where the platform's types aren't
   * known yet, which leaves the server to choose.
   */
  postType: string
  /** The copy is split into a thread on the way, so the menu says so. */
  splits: boolean
  /**
   * The account the copy goes out through, when the target is another chat of
   * the same Telegram workspace rather than another platform (CON-589).
   */
  accountId?: string
}

/**
 * The type a word-for-word copy of a post takes on a platform — the server's
 * `copyType` (ogen `usecase/post_actions/adapt`), which clone and adapt both
 * apply when no type is sent (CON-674): a thread where the platform takes
 * threads and the original is one or is too long for one post there; else
 * the original's type when the platform has it; else `text-post` when it has
 * that; else its first other type in slug order. Given the types the platform
 * publishes and the campaign allows, not the server's wider label map, so a
 * type it would refuse is never sent.
 */
export function copyType(input: {
  sourceType: string
  /** The platform takes threads (for this campaign). */
  takesThread: boolean
  /** The original is too long for one post there. */
  tooLong: boolean
  /** The platform's post types, by slug. */
  types: readonly string[]
}): string {
  const { sourceType, types } = input
  if (input.takesThread && (sourceType === SEQUENCE_SLUG || input.tooLong))
    return SEQUENCE_SLUG
  if (sourceType && sourceType !== SEQUENCE_SLUG && types.includes(sourceType))
    return sourceType
  if (types.includes('text-post')) return 'text-post'
  return types.filter((type) => type !== SEQUENCE_SLUG).sort()[0] ?? ''
}

/**
 * Where "Duplicate into draft" can put a copy: the post's own platform first,
 * then the campaign's other platforms, in the campaign's order — each with the
 * type the copy becomes there (`copyType`).
 *
 * A post that is not a thread goes over as one when its target takes threads
 * and the body is too long for a single post there — the clone splits it on
 * the way (CON-555), so the draft never lands failing its Length check. A
 * thread stays one wherever threads are taken.
 */
export function duplicateTargets(input: {
  sourcePlatformId: string
  /** The original's stored type; `''` for an automatic one. */
  sourceType: string
  campaignPlatformIds: string[]
  /** The body's published length. */
  length: number
  /** The campaign takes the thread type on this platform. */
  takesThread: (platformId: string) => boolean
  /** The platform's single-post ceiling; `null` for none. */
  singleLimit: (platformId: string) => number | null
  /**
   * The types the platform publishes and the campaign allows there, by slug;
   * empty while unknown.
   */
  typesOf: (platformId: string) => readonly string[]
}): DuplicateTarget[] {
  const ids = [
    input.sourcePlatformId,
    ...input.campaignPlatformIds.filter((id) => id !== input.sourcePlatformId),
  ].filter(Boolean)
  const sourceIsThread = input.sourceType === SEQUENCE_SLUG
  return ids.map((platformId): DuplicateTarget => {
    const takesThread = input.takesThread(platformId)
    const limit = input.singleLimit(platformId)
    const tooLong = limit !== null && input.length > limit
    const postType = copyType({
      sourceType: input.sourceType,
      takesThread,
      tooLong,
      types: input.typesOf(platformId),
    })
    return {
      platformId,
      postType,
      splits: takesThread && !sourceIsThread && tooLong,
    }
  })
}
