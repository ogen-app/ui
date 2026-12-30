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
   * What to ask the clone for: `thread`, another of the target's slugs (a
   * pin's `video` or `image-post`, CON-591), or `''` to let the server
   * choose.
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
 * Where "Duplicate into draft" can put a copy: the post's own platform first,
 * then the campaign's other platforms, in the campaign's order.
 *
 * A post that is not a thread goes over as one when its target takes threads
 * and the body is too long for a single post there — the clone splits it on
 * the way (CON-555), so the draft never lands failing its Length check. A
 * thread stays one wherever threads are taken. Everything else is copied as
 * it is, and the server keeps the type or falls back to the target's default.
 */
export function duplicateTargets(input: {
  sourcePlatformId: string
  sourceIsThread: boolean
  campaignPlatformIds: string[]
  /** The body's published length. */
  length: number
  /** The campaign takes the thread type on this platform. */
  takesThread: (platformId: string) => boolean
  /** The platform's single-post ceiling; `null` for none. */
  singleLimit: (platformId: string) => number | null
}): DuplicateTarget[] {
  const ids = [
    input.sourcePlatformId,
    ...input.campaignPlatformIds.filter((id) => id !== input.sourcePlatformId),
  ].filter(Boolean)
  return ids.map((platformId): DuplicateTarget => {
    if (!input.takesThread(platformId)) {
      return { platformId, postType: '', splits: false }
    }
    if (input.sourceIsThread) {
      return { platformId, postType: SEQUENCE_SLUG, splits: false }
    }
    const limit = input.singleLimit(platformId)
    const splits = limit !== null && input.length > limit
    return { platformId, postType: splits ? SEQUENCE_SLUG : '', splits }
  })
}
