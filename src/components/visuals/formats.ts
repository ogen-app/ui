import type { Insets, Shape } from './model'

/**
 * Every place a picture is published, as the canvas it needs.
 *
 * Sizes are each network's recommended upload, not its minimum. The safe
 * area is what the network itself covers or crops, as fractions of the
 * canvas: a story's top 13% is the account header and its bottom 18% the
 * reply bar, and a 4:5 feed post is shown cropped to 3:4 on the profile
 * grid. Copy and logos stay inside it; photos bleed past it.
 *
 * Kept here rather than read from `platformDictionary` because CON-123 is
 * still settling which of these the server's seed should own.
 */
export type NetworkId = 'instagram' | 'linkedin' | 'x' | 'threads'

export type Format = {
  /** `<network>-<shape name>`: the key, and the export's file name. */
  id: string
  network: NetworkId
  /** `visuals.format.<use>` in the catalogue. */
  use: 'feed' | 'portrait' | 'story' | 'landscape' | 'post'
  ratio: string
  width: number
  height: number
  safe: Insets
}

const NONE: Insets = { top: 0, right: 0, bottom: 0, left: 0 }

export const NETWORKS: readonly NetworkId[] = [
  'instagram',
  'linkedin',
  'x',
  'threads',
]

export const FORMATS: readonly Format[] = [
  {
    id: 'instagram-square',
    network: 'instagram',
    use: 'feed',
    ratio: '1:1',
    width: 1080,
    height: 1080,
    safe: NONE,
  },
  {
    id: 'instagram-portrait',
    network: 'instagram',
    use: 'portrait',
    ratio: '4:5',
    width: 1080,
    height: 1350,
    // The profile grid shows the middle 3:4 — 1012.5 of 1080 across.
    safe: { top: 0, right: 0.031, bottom: 0, left: 0.031 },
  },
  {
    id: 'instagram-story',
    network: 'instagram',
    use: 'story',
    ratio: '9:16',
    width: 1080,
    height: 1920,
    safe: { top: 0.13, right: 0, bottom: 0.18, left: 0 },
  },
  {
    id: 'linkedin-landscape',
    network: 'linkedin',
    use: 'landscape',
    ratio: '1.91:1',
    width: 1200,
    height: 627,
    safe: NONE,
  },
  {
    id: 'linkedin-square',
    network: 'linkedin',
    use: 'feed',
    ratio: '1:1',
    width: 1200,
    height: 1200,
    safe: NONE,
  },
  {
    id: 'x-landscape',
    network: 'x',
    use: 'landscape',
    ratio: '16:9',
    width: 1600,
    height: 900,
    safe: NONE,
  },
  {
    id: 'threads-portrait',
    network: 'threads',
    use: 'portrait',
    ratio: '4:5',
    width: 1080,
    height: 1350,
    safe: NONE,
  },
]

export function shapeOf(width: number, height: number): Shape {
  const aspect = width / height
  if (aspect < 0.7) return 'tall'
  if (aspect < 0.95) return 'portrait'
  if (aspect <= 1.05) return 'square'
  return 'wide'
}

export function formatById(id: string): Format | undefined {
  return FORMATS.find((f) => f.id === id)
}
