import type { Campaign, CampaignPlatformOptions } from '@/types/campaigns'
import type { PinterestBoard } from '@/types/integrations'
import type { PinterestOptions, Post } from '@/types/posts'

/**
 * The rules a pin is held to that this build has to know before the server is
 * asked (CON-591, API in CON-590): where its board comes from, what its link
 * may be, what the link is sent as, and the 2:3 shape. Each mirrors a Go rule
 * named beside it — the server re-runs them all and is the one that counts.
 */

/** Zernio's slug for Pinterest. */
export const PINTEREST = 'pinterest'

/** The shape Pinterest shows best: 2 wide by 3 tall. */
export const PIN_RATIO = 2 / 3

/** How far off 2:3 still counts as 2:3 — `pinRatioTolerance` in `pin_advice.go`. */
const PIN_RATIO_TOLERANCE = 0.02

/** How many pins Pinterest takes from one account in a day. */
export const PINS_PER_DAY = 25

/** A pin's own options, or an empty set. */
export function pinterestOptions(
  post: Pick<Post, 'platform_options'>,
): PinterestOptions {
  return post.platform_options?.pinterest ?? {}
}

/**
 * Sets one of a pin's options, or clears it with `undefined`. The pin's block
 * goes when it empties, so a post that never set one restates none.
 */
export function setPinOption<K extends keyof PinterestOptions>(
  d: Post,
  key: K,
  value: PinterestOptions[K] | undefined,
) {
  const pin: PinterestOptions = { ...d.platform_options?.pinterest }
  if (value === undefined) delete pin[key]
  else pin[key] = value
  const next = { ...d.platform_options }
  if (Object.keys(pin).length > 0) next.pinterest = pin
  else delete next.pinterest
  d.platform_options = next
}

/** Puts the pin on a board, or back on its default with `null`. */
export function setPinBoard(
  d: Post,
  board: Pick<PinterestBoard, 'id' | 'name'> | null,
) {
  setPinOption(d, 'board_id', board?.id)
  setPinOption(d, 'board_name', board?.name)
}

/**
 * Where a pin's board comes from, as the submit worker and the schedule gate
 * pick it (`pinterestboards.NamedBoard` then the account's default): the
 * post's own, else the campaign's default for the account, else the account's.
 */
export type BoardSource = 'post' | 'campaign' | 'account'

export type ResolvedBoard = {
  /** The id the pin goes to, or `null` when nothing names one. */
  id: string | null
  /** The board itself, once the account's list has it. */
  board: PinterestBoard | null
  /** Its name — the board's, else the one Ogen kept on the post. */
  name: string
  source: BoardSource | null
  /**
   * The board is named but no longer on the account: the list came back
   * without it. The server holds such a pin as `board_missing` rather than
   * letting Pinterest pick one.
   */
  missing: boolean
  /** The account's default, for "Use the default". */
  accountDefault: PinterestBoard | null
}

/**
 * Resolves the board a pin publishes to against the account's boards.
 * `boards` undefined is a list not loaded yet: nothing is called missing then.
 */
export function resolvePinBoard(
  post: Pick<Post, 'platform_options'>,
  campaign: Pick<Campaign, 'target_platforms'> | null | undefined,
  platformId: string,
  accountId: string | undefined,
  boards: PinterestBoard[] | undefined,
): ResolvedBoard {
  const options = pinterestOptions(post)
  const accountDefault = boards?.find((b) => b.isDefault) ?? null
  const campaignBoard = accountId
    ? campaignDefaultBoard(campaign, platformId, accountId)
    : undefined
  const named: { id: string; source: BoardSource } | null = options.board_id
    ? { id: options.board_id, source: 'post' }
    : campaignBoard
      ? { id: campaignBoard, source: 'campaign' }
      : null
  if (named) {
    const board = boards?.find((b) => b.id === named.id) ?? null
    return {
      id: named.id,
      board,
      name:
        board?.name ??
        (named.source === 'post' ? (options.board_name ?? '') : ''),
      source: named.source,
      missing: boards !== undefined && !board,
      accountDefault,
    }
  }
  return {
    id: accountDefault?.id ?? null,
    board: accountDefault,
    name: accountDefault?.name ?? '',
    source: accountDefault ? 'account' : null,
    missing: false,
    accountDefault,
  }
}

/**
 * A campaign platform entry's options as they are stored: a cleared board
 * choice and an empty link dropped, and no block at all once nothing is left.
 */
export function cleanCampaignOptions(
  options: CampaignPlatformOptions | undefined,
): CampaignPlatformOptions | undefined {
  const boards = Object.fromEntries(
    Object.entries(options?.default_boards ?? {}).filter(([, id]) => !!id),
  )
  const out: CampaignPlatformOptions = {}
  if (Object.keys(boards).length > 0) out.default_boards = boards
  const link = options?.default_link?.trim()
  if (link) out.default_link = link
  return Object.keys(out).length > 0 ? out : undefined
}

/** The campaign's default board for one account on one platform. */
export function campaignDefaultBoard(
  campaign: Pick<Campaign, 'target_platforms'> | null | undefined,
  platformId: string,
  accountId: string,
): string | undefined {
  return campaign?.target_platforms.find((tp) => tp.id === platformId)?.options
    ?.default_boards?.[accountId]
}

/**
 * The boards in the picker's two groups: the ones this workspace pinned to
 * lately, newest first, then every board by name. A board in Recent is not
 * repeated under All.
 */
export function boardGroups(
  boards: PinterestBoard[],
  query: string,
  recentCount = 3,
): { recent: PinterestBoard[]; all: PinterestBoard[] } {
  const q = query.trim().toLowerCase()
  const matching = q
    ? boards.filter((b) => b.name.toLowerCase().includes(q))
    : boards
  const recent = matching
    .filter((b) => b.lastUsedAt)
    .sort(
      (a, b) =>
        new Date(b.lastUsedAt ?? 0).getTime() -
        new Date(a.lastUsedAt ?? 0).getTime(),
    )
    .slice(0, recentCount)
  const inRecent = new Set(recent.map((b) => b.id))
  const all = matching
    .filter((b) => !inRecent.has(b.id))
    .sort((a, b) => a.name.localeCompare(b.name))
  return { recent, all }
}

/** Whether a board is only visible to its owner and collaborators. */
export function isSecretBoard(privacy: string | undefined): boolean {
  return (privacy ?? '').toLowerCase() === 'secret'
}

/**
 * URL shorteners a destination link must not use — `shortenerHosts` in
 * `domain/platforms/destination.go`, word for word.
 */
const SHORTENER_HOSTS = new Set([
  'bit.ly',
  't.co',
  'tinyurl.com',
  'ow.ly',
  'buff.ly',
  'is.gd',
  'rebrand.ly',
  'lnkd.in',
  'goo.gl',
  't.ly',
  'cutt.ly',
  'shorturl.at',
  'rb.gy',
  'tiny.cc',
  'bl.ink',
  's.id',
  'v.gd',
])

/** Whether a link points at a known URL shortener. */
export function isShortLink(link: string): boolean {
  const url = parseLink(link)
  if (!url) return false
  return SHORTENER_HOSTS.has(url.hostname.toLowerCase().replace(/^www\./, ''))
}

/**
 * What is wrong with a destination link, in the server's rule names
 * (`DestinationLinkError`): not a web address, not https, or a short link.
 * `null` when it passes, and for no link at all — a pin may have none.
 */
export type LinkProblem = 'invalid_link' | 'link_not_https' | 'link_shortened'

export function linkProblem(link: string): LinkProblem | null {
  const trimmed = link.trim()
  if (!trimmed) return null
  const url = parseLink(trimmed)
  if (!url || (url.protocol !== 'http:' && url.protocol !== 'https:'))
    return 'invalid_link'
  if (url.protocol !== 'https:') return 'link_not_https'
  if (isShortLink(trimmed)) return 'link_shortened'
  return null
}

/** A link's host without `www.`, or `''`. */
export function linkDomain(link: string): string {
  return parseLink(link)?.hostname.replace(/^www\./, '') ?? ''
}

function parseLink(link: string): URL | null {
  try {
    const url = new URL(link.trim())
    return url.host ? url : null
  } catch {
    return null
  }
}

/**
 * A campaign name as a `utm_campaign` value — `platforms.CampaignSlug`:
 * lower-case letters and digits, runs of anything else one dash.
 */
export function campaignSlug(name: string): string {
  let out = ''
  let dash = false
  for (const ch of name.toLowerCase()) {
    if (/[\p{L}\p{N}]/u.test(ch)) {
      if (dash && out) out += '-'
      out += ch
      dash = false
    } else {
      dash = true
    }
  }
  return out
}

/**
 * The link as it is sent when the account tags links —
 * `platforms.TagLink(link, "pinterest", campaign)`. A parameter the link
 * already has is kept; one that doesn't parse is returned as it is.
 */
export function taggedLink(link: string, campaignName: string): string {
  const url = parseLink(link)
  if (!url) return link
  const set = (key: string, value: string) => {
    if (value && !url.searchParams.has(key)) url.searchParams.set(key, value)
  }
  set('utm_source', PINTEREST)
  set('utm_medium', 'social')
  set('utm_campaign', campaignSlug(campaignName))
  // Go's `Query().Encode()` writes the parameters sorted by name, so the
  // link said here is the link sent.
  url.searchParams.sort()
  return url.toString()
}

/**
 * The form two links are compared in — `platforms.NormalizeLink`: host
 * lower-case without `www.`, no `utm_*`, no fragment, no trailing slash.
 */
export function normalizeLink(link: string): string {
  const url = parseLink(link)
  if (!url) return link.trim()
  url.hash = ''
  for (const key of [...url.searchParams.keys()])
    if (key.toLowerCase().startsWith('utm_')) url.searchParams.delete(key)
  url.searchParams.sort()
  const host = url.hostname.toLowerCase().replace(/^www\./, '')
  const path = url.pathname.replace(/\/+$/, '')
  const query = url.searchParams.toString()
  return `${url.protocol}//${host}${url.port ? `:${url.port}` : ''}${path}${query ? `?${query}` : ''}`
}

/** Whether a picture is 2:3, within the advice's tolerance. */
export function isPinShape(width: number, height: number): boolean {
  if (width <= 0 || height <= 0) return true
  return Math.abs(width / height - PIN_RATIO) <= PIN_RATIO_TOLERANCE
}

/** A crop, in the source image's pixels. */
export type CropRect = { x: number; y: number; width: number; height: number }

/** The largest 2:3 rectangle the image holds, centred. */
export function largestPinCrop(width: number, height: number): CropRect {
  let w = width
  let h = Math.round(w / PIN_RATIO)
  if (h > height) {
    h = height
    w = Math.round(h * PIN_RATIO)
  }
  return {
    x: Math.round((width - w) / 2),
    y: Math.round((height - h) / 2),
    width: w,
    height: h,
  }
}

/**
 * Keeps a crop 2:3 and inside the image: its width decides its height, it is
 * no smaller than `min` pixels wide, and it is moved back in when it spills.
 */
export function fitPinCrop(
  rect: CropRect,
  imageWidth: number,
  imageHeight: number,
  min = 60,
): CropRect {
  const largest = largestPinCrop(imageWidth, imageHeight)
  const width = Math.round(
    Math.min(largest.width, Math.max(Math.min(min, largest.width), rect.width)),
  )
  const height = Math.min(imageHeight, Math.round(width / PIN_RATIO))
  const x = Math.round(Math.min(Math.max(0, rect.x), imageWidth - width))
  const y = Math.round(Math.min(Math.max(0, rect.y), imageHeight - height))
  return { x, y, width, height }
}

/**
 * The frames a Video Pin's cover strip offers: five, from the start to just
 * before the end, in whole milliseconds.
 */
export function coverFrames(durationMs: number, count = 5): number[] {
  if (durationMs <= 0) return [0]
  const last = Math.max(0, durationMs - 1000)
  return Array.from({ length: count }, (_, i) =>
    Math.round((last * i) / Math.max(1, count - 1)),
  )
}
