import { useMemo } from 'react'
import type { TFunction } from 'i18next'
import { useWorkspacePosts } from '@/hooks/usePosts'
import { normalizeLink, type LinkProblem } from '@/lib/pinterest'
import { isSubmitted } from '@/lib/postStatusMachine'
import type { Post } from '@/types/posts'

/**
 * The pin screens' rules that aren't components (CON-591): how a refused
 * link is worded, which failure codes are a pin's, and which other pins share
 * this one's page and where spacing would move it.
 */

/** The link problem, in the words under the field. */
export function linkProblemText(problem: LinkProblem, t: TFunction): string {
  switch (problem) {
    case 'invalid_link':
      return t('pinterest.link.invalid')
    case 'link_not_https':
      return t('pinterest.link.notHttps')
    case 'link_shortened':
      return t('pinterest.link.shortened')
  }
}

/** The `failure_reason` codes a pin's publish can end in (CON-590). */
export const PIN_FAILURE_CODES = [
  'link_unreachable',
  'link_invalid',
  'board_missing',
  'board_required',
  'daily_limit',
  'duplicate_content',
] as const
export type PinFailureCode = (typeof PIN_FAILURE_CODES)[number]

/** The code of a failed pin's reason, when it is one of Pinterest's. */
export function pinFailureCode(
  post: Pick<Post, 'status' | 'failure_reason'>,
): PinFailureCode | null {
  if (post.status !== 'failed' || !post.failure_reason) return null
  const code = post.failure_reason.split(': ')[0]
  return (PIN_FAILURE_CODES as readonly string[]).includes(code)
    ? (code as PinFailureCode)
    : null
}

/** How far apart two pins of one page should go — the advice's own window. */
export const PIN_SPACING_MS = 2 * 24 * 60 * 60 * 1000

/** When a pin goes, or went, out. */
function pinTime(
  p: Pick<Post, 'scheduled_at' | 'published_at'>,
): number | null {
  const iso = p.published_at ?? p.scheduled_at
  if (!iso) return null
  const ms = new Date(iso).getTime()
  return Number.isNaN(ms) ? null : ms
}

/**
 * The workspace's pins of the same page as this one, this one included,
 * read from the workspace's post list: same platform, same link once both are
 * normalised (`normalizeLink`, as the server compares them).
 */
export function useLinkPins(doc: Post): Post[] {
  const { data } = useWorkspacePosts()
  const link = (doc.cta_url ?? '').trim()
  return useMemo(() => {
    if (!link) return []
    const key = normalizeLink(link)
    const others = (data ?? []).filter(
      (p) =>
        p.id !== doc.id &&
        p.platform_id === doc.platform_id &&
        !!p.cta_url?.trim() &&
        normalizeLink(p.cta_url) === key,
    )
    return [doc, ...others].sort(
      (a, b) => (pinTime(a) ?? Infinity) - (pinTime(b) ?? Infinity),
    )
  }, [data, doc, link])
}

/**
 * Where this pin could go so that no other pin of its page is within two
 * days of it: its own date, or tomorrow when it has none, moved past every
 * pin it lands too close to — keeping its time of day. `null` when it is
 * already clear, or is out already.
 */
export function spacedDate(
  doc: Post,
  pins: Post[],
  now = Date.now(),
): string | null {
  if (isSubmitted(doc.status)) return null
  const others = pins
    .filter((p) => p.id !== doc.id)
    .map(pinTime)
    .filter((ms): ms is number => ms !== null)
    .sort((a, b) => a - b)
  if (others.length === 0) return null
  const own = pinTime(doc)
  let at = own ?? now + 24 * 60 * 60 * 1000
  for (let i = 0; i <= others.length; i++) {
    const clash = others.find((ms) => Math.abs(ms - at) < PIN_SPACING_MS)
    if (clash === undefined) break
    at = clash + PIN_SPACING_MS
  }
  if (own !== null && at === own) return null
  return new Date(at).toISOString()
}
