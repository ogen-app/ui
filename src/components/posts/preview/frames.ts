/**
 * Which shape a card draws its media in.
 *
 * The networks all run two frames: the feed's (landscape on LinkedIn, square
 * on Instagram, whatever the file is on Facebook) and a full-height vertical
 * one for the short-video formats. The post type is what picks between them,
 * and drawing the wrong one shows the user a crop that will never exist.
 */

/**
 * Post types rendered in a 9:16 frame. Slugs come from
 * `platformDictionary.ts` — `reel` on Facebook and Instagram, `short` on
 * YouTube, `story` on both of the first two.
 */
const VERTICAL_TYPES = new Set(['reel', 'short', 'story'])

/**
 * 9:16 for the vertical formats, otherwise the caller's feed default — which
 * may be `undefined`, meaning "let the media keep its own shape". The
 * overloads say what the implementation guarantees: give it a default and a
 * number always comes back.
 */
export function frameAspect(postType: string, feedAspect: number): number
export function frameAspect(
  postType: string,
  feedAspect?: number,
): number | undefined
export function frameAspect(
  postType: string,
  feedAspect?: number,
): number | undefined {
  return VERTICAL_TYPES.has(postType) ? 9 / 16 : feedAspect
}

/** The narrowest and widest shape a network shows a feed image at. */
export type AspectRange = { min: number; max: number }

/**
 * What each feed does with a file's own shape: it keeps it inside the range
 * and crops whatever is outside to the nearer end. A 2:3 portrait comes out
 * 4:5 on Instagram, a 3:1 banner 1.91:1. Facebook and X are absent on purpose:
 * a lone image there keeps its shape, and the card draws it so.
 *
 * Threads is Instagram's pipeline and takes the same range.
 */
export const FEED_RANGES = {
  instagram: { min: 4 / 5, max: 1.91 },
  threads: { min: 4 / 5, max: 1.91 },
  linkedin: { min: 4 / 5, max: 1.91 },
} satisfies Record<string, AspectRange>

/**
 * A file's width-to-height ratio, brought inside the network's range.
 * `undefined` while the file has not been measured yet, so a caller can tell
 * "unknown" from "square" and pick its own placeholder.
 */
export function fitAspect(
  natural: number | undefined,
  range: AspectRange,
): number | undefined {
  if (natural === undefined || !Number.isFinite(natural) || natural <= 0)
    return undefined
  return Math.min(range.max, Math.max(range.min, natural))
}
