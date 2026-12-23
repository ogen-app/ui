import type { TFunction } from 'i18next'
import type { Post } from '@/types/posts'
import type {
  PlatformValidationError,
  PostAttachmentWithValidation,
} from '@/types/attachments'
import { getPostTypeLabel, type PlatformInfo } from '@/lib/platformDictionary'
import {
  mediaKindOf,
  strandedAttachments,
  type MediaPolicy,
} from '@/lib/postMedia'
import type { PublishingAccountResolution } from '@/lib/publishingAccount'
import { charCount, markdownToSocialText } from '@/lib/socialText'
import { altTextState, describableImages } from '@/lib/altText'
import { counted, formatNumber } from '@/lib/intl'
import { publishedLength } from '@/lib/telegramText'

/**
 * `fail` blocks publishing (the server would reject it), `warn` is
 * non-blocking but likely to disappoint on the platform, `pending` is a
 * check whose inputs haven't loaded yet.
 */
export type CheckStatus = 'pass' | 'warn' | 'fail' | 'pending'

export type PostCheck = {
  id: string
  label: string
  status: CheckStatus
  detail?: string
  /** Set on a failing or warning check: what is wrong, as one sentence. */
  problem?: CheckProblem
  /**
   * The fix, when the row can make it in one step — "Make it a thread",
   * "Retry". Already worded: the label goes through the catalogue where the
   * row is built.
   */
  action?: { label: string; run: () => void }
  /** A second way out beside `action` — "Keep this shape" beside "Crop". */
  secondaryAction?: { label: string; run: () => void }
}

/**
 * What is wrong, for someone who has not opened the Checks tab — the
 * Overview's Health row says "Length is 106 characters over." rather than
 * the row's label and its measurement. Keyed rather than worded, so the
 * component words it through the catalogue
 * (`posts.editor.overview.problems.*`); `text` is a server message, which
 * arrives already worded.
 */
export type CheckProblem =
  { key: CheckProblemKey; count?: number; max?: number } | { text: string }

export type CheckProblemKey =
  | 'platform'
  | 'postType'
  | 'videoUnsupported'
  | 'videoTitle'
  | 'titleOver'
  | 'copy'
  | 'copyEmpty'
  | 'lengthOver'
  | 'needVideo'
  | 'needImage'
  | 'needFile'
  | 'tooFew'
  | 'tooMany'
  | 'unwanted'
  | 'wrongKind'
  | 'altText'

export type EvaluateInput = {
  post: Post
  /**
   * The post's platform, already resolved from `post.platform_id` by the
   * caller (`usePlatformCatalog().resolve`). Undefined means no platform is
   * picked, this build does not support the one that is, or the platform list
   * has not loaded — all three are "we cannot say what this publishes as", and
   * the platform check fails on each.
   */
  platform: PlatformInfo | undefined
  policy: MediaPolicy
  attachments: PostAttachmentWithValidation[]
  /** False while the attachment list or the post-type rules are in flight. */
  ready: boolean
  /** Post-level rule failures from the attachments endpoint. */
  postValidation: PlatformValidationError[]
  /** The post type requires copy (from the server's rule). */
  requiresContent: boolean
  /**
   * The platform's character ceiling (from the server, CON-91). `null` is a
   * platform with no limit; `undefined` is one whose limit hasn't loaded yet,
   * which shows as pending rather than flashing a pass.
   */
  maxContentChars: number | null | undefined
  /**
   * The platform's title ceiling (CON-160). `null` on the five platforms that
   * set none — the title is then Ogen's own label and never published — and
   * `undefined` while the platform row is in flight.
   */
  maxTitleChars: number | null | undefined
  /**
   * The post publishes as a chain rather than one post (CON-196). Every
   * ceiling this file measures is per published post, and a chain has many —
   * so the two checks that measure one (length, and the media cap) stand down
   * here and are answered per post by `planThread`, in the row the route
   * appends.
   */
  sequence: boolean
}

/** `length` against `limit`, as every measured row says it. */
function measured(t: TFunction, length: number, limit: number): string {
  const values = { length: formatNumber(length), limit: formatNumber(limit) }
  return length > limit
    ? t('posts.firstComment.check.over', {
        ...values,
        over: formatNumber(length - limit),
      })
    : t('posts.firstComment.check.within', values)
}

export function evaluatePost(t: TFunction, input: EvaluateInput): PostCheck[] {
  const {
    post,
    platform,
    policy,
    requiresContent,
    maxContentChars,
    maxTitleChars,
    sequence,
  } = input
  const checks: PostCheck[] = []

  checks.push({
    id: 'platform',
    label: t('posts.editor.settings.platform'),
    status: platform ? 'pass' : 'fail',
    detail: platform ? platform.name : t('posts.editor.checks.pickPlatform'),
    problem: platform ? undefined : { key: 'platform' },
  })

  const typeLabel = post.platform_post_type
    ? getPostTypeLabel(platform, post.platform_post_type)
    : ''
  checks.push({
    id: 'post-type',
    label: t('posts.postType.checkLabel'),
    status: !post.platform_post_type
      ? 'fail'
      : policy.videoUnsupported
        ? 'warn'
        : 'pass',
    detail: !post.platform_post_type
      ? t('posts.editor.checks.pickPostType')
      : policy.videoUnsupported
        ? t('posts.editor.checks.videoUnsupported', { type: typeLabel })
        : typeLabel,
    problem: !post.platform_post_type
      ? { key: 'postType' }
      : policy.videoUnsupported
        ? { key: 'videoUnsupported' }
        : undefined,
  })

  // No account check here, deliberately. Who the post publishes as is metadata,
  // and it is already set, shown and corrected one line above in the
  // quick-settings bar — this bar answers whether the *content* satisfies the
  // platform. `hasVisibleProblem` still tests it, because a calendar card has
  // no quick-settings bar to say it instead.

  // Mirrors `platforms.ValidatePostType`'s `requires_video_title` branch: a
  // video post type on a platform that demands a title (YouTube) cannot leave
  // Draft without one. The title field is the post's existing one — Ogen
  // carries no separate video-metadata form, because Zernio's submit request
  // takes nothing beyond `title` today.
  if (policy.kinds.includes('video') && policy.video?.requiresTitle) {
    const titled = (post.title ?? '').trim().length > 0
    checks.push({
      id: 'video-title',
      label: t('posts.editor.titlePlaceholder'),
      status: titled ? 'pass' : 'fail',
      detail: titled
        ? undefined
        : platform
          ? t('posts.editor.checks.videoTitle', { platform: platform.name })
          : t('posts.editor.checks.videoTitleUnnamed'),
      problem: titled ? undefined : { key: 'videoTitle' },
    })
  }

  // The title cap, where the platform publishes a title at all (CON-160).
  // Silent on the five that don't: there the title is Ogen's own label, and a
  // check on it would be a check on nothing.
  if (maxTitleChars) {
    const titleLength = charCount((post.title ?? '').trim())
    const over = titleLength > maxTitleChars
    checks.push({
      id: 'title-limit',
      label: t('posts.editor.checks.titleLength'),
      status: over ? 'fail' : 'pass',
      detail: measured(t, titleLength, maxTitleChars),
      problem: over
        ? { key: 'titleOver', count: titleLength - maxTitleChars }
        : undefined,
    })
  }

  // Measured on the flattened text, not the Markdown the editor stores: the
  // syntax characters (`**`, `## `, the brackets around a link) are not part
  // of what a platform receives, so counting them reports a length the
  // network never sees. Copy that is only formatting — a lone `---` — also
  // flattens to nothing, which is the honest answer for "is there copy".
  const published = markdownToSocialText(post.content ?? '')
  const content = published.trim()
  checks.push({
    id: 'content',
    label: t('posts.editor.checks.copy'),
    status: content ? 'pass' : requiresContent ? 'fail' : 'warn',
    detail: content
      ? undefined
      : requiresContent
        ? t('posts.editor.checks.copyNeeded')
        : t('posts.editor.checks.copyEmpty'),
    problem: content
      ? undefined
      : { key: requiresContent ? 'copy' : 'copyEmpty' },
  })

  // A thread has no single length to check: the ceiling is per post of the
  // chain, so measuring the whole body against it is wrong in both directions
  // — it fails a thread that is fine and says nothing about the one post that
  // isn't. Each post's length is the gate's verdict, read off the preview, and
  // the thread's own row reports it (`planThread`, CON-284).
  if (!sequence) {
    // The platform's own measure: Telegram's is the text it shows.
    const length = publishedLength(post.content ?? '', platform?.zernioId)
    if (maxContentChars === undefined) {
      checks.push({
        id: 'char-limit',
        label: t('posts.editor.checks.length'),
        status: 'pending',
        detail: t('posts.sequence.check.pending'),
      })
    } else if (maxContentChars === null) {
      // No ceiling on this platform — still worth showing the count, since the
      // check disappearing entirely reads as "not checked".
      checks.push({
        id: 'char-limit',
        label: t('posts.editor.checks.length'),
        status: 'pass',
        detail: t('posts.editor.checks.noLimit', counted(length)),
      })
    } else {
      const over = length > maxContentChars
      checks.push({
        id: 'char-limit',
        label: t('posts.editor.checks.length'),
        status: over ? 'fail' : 'pass',
        detail: measured(t, length, maxContentChars),
        problem: over
          ? { key: 'lengthOver', count: length - maxContentChars }
          : undefined,
      })
    }
  }

  checks.push(...mediaChecks(t, input))

  return checks
}

const NEED = {
  video: 'needVideo',
  image: 'needImage',
  file: 'needFile',
} as const satisfies Record<string, CheckProblemKey>

function mediaChecks(
  t: TFunction,
  { policy, attachments, ready, postValidation, sequence }: EvaluateInput,
): PostCheck[] {
  const checks: PostCheck[] = []

  if (!ready) {
    return [
      {
        id: 'media-count',
        label: t('posts.media.title'),
        status: 'pending',
        detail: t('posts.sequence.check.pending'),
      },
    ]
  }

  const count = attachments.length
  const n = formatNumber(count)
  if (policy.accepts) {
    const belowMin = count < policy.min
    // On a thread the cap is what *one post* takes, and the files are spread
    // across the chain — six images over three posts is legal where six on one
    // is not. The thread's own row measures them per post.
    const aboveMax = !sequence && policy.max !== null && count > policy.max
    checks.push({
      id: 'media-count',
      label: t('posts.media.title'),
      status: belowMin ? 'fail' : aboveMax ? 'warn' : 'pass',
      detail: belowMin
        ? policy.min === 1
          ? t(`posts.editor.checks.need.${mediaKindOf(policy)}`)
          : t(`posts.editor.checks.needAtLeast.${mediaKindOf(policy)}`, {
              ...counted(policy.min),
              attached: n,
            })
        : aboveMax
          ? t('posts.editor.checks.tooManyAttached', {
              n,
              max: formatNumber(policy.max ?? 0),
            })
          : count === 0
            ? t('posts.editor.checks.noneAttached')
            : t('posts.editor.checks.attached', { n }),
      problem: belowMin
        ? policy.min === 1
          ? { key: NEED[mediaKindOf(policy)] }
          : { key: 'tooFew', count: policy.min - count }
        : aboveMax
          ? {
              key: 'tooMany',
              count: count - (policy.max ?? 0),
              max: policy.max ?? 0,
            }
          : undefined,
    })
  } else if (count > 0) {
    checks.push({
      id: 'media-count',
      label: t('posts.media.title'),
      status: 'warn',
      detail: t('posts.editor.checks.unwanted', { n }),
      problem: { key: 'unwanted' },
    })
  }

  const stranded = strandedAttachments(attachments, policy)
  if (policy.accepts && stranded.length > 0) {
    checks.push({
      id: 'media-kind',
      label: t('posts.editor.checks.mediaType'),
      status: 'fail',
      detail: t('posts.editor.checks.wrongKind', counted(stranded.length)),
      problem: { key: 'wrongKind', count: stranded.length },
    })
  }

  const alt = altTextCheck(t, policy, attachments)
  if (alt) checks.push(alt)

  // Soft per-file and post-level failures the server already computed
  // against the post's platform (size, format, animated GIF, image+PDF mix).
  const fileIssues = new Set<string>()
  for (const e of postValidation) if (e.message) fileIssues.add(e.message)
  for (const a of attachments) {
    for (const e of a.platform_validation ?? [])
      if (e.message) fileIssues.add(e.message)
  }
  for (const [i, message] of [...fileIssues].entries()) {
    checks.push({
      id: `media-rule-${i}`,
      label: t('posts.editor.checks.mediaRules'),
      status: 'warn',
      detail: message,
      problem: { text: message },
    })
  }

  return checks
}

/**
 * Whether the images say what they show. A warning at most: a post publishes
 * without alt text, it is only less readable for anyone using a screen reader.
 * Silent where it means nothing — no images, a post type that publishes none,
 * or a platform that takes no alt text. A description over the platform's cap
 * is not this row's to report: the server flags it per file, and that arrives
 * with the other media rules.
 */
function altTextCheck(
  t: TFunction,
  policy: MediaPolicy,
  attachments: PostAttachmentWithValidation[],
): PostCheck | null {
  if (!policy.accepts || policy.altTextMax === 0) return null
  const images = describableImages(attachments)
  if (images.length === 0) return null
  const missing = images.filter((a) => altTextState(a) === 'missing').length
  return {
    id: 'alt-text',
    label: t('posts.media.altText.title'),
    status: missing > 0 ? 'warn' : 'pass',
    detail:
      missing === 0
        ? t('posts.editor.checks.described', counted(images.length))
        : images.length === 1
          ? t('posts.editor.checks.altMissingOnly')
          : t('posts.editor.checks.altMissing', {
              ...counted(missing),
              total: formatNumber(images.length),
            }),
    problem: missing > 0 ? { key: 'altText', count: missing } : undefined,
  }
}

/**
 * The part of `evaluatePost` that needs the post row and the account
 * resolution — no attachment fetch, no server-side post-type rules.
 *
 * The calendar draws a card per post straight from the list payload, so this
 * is as much as "something is wrong here" can mean there. Everything it
 * returns true for is also a `fail` in the full check set; the reverse does
 * not hold (a missing caption or an over-limit body needs the editor's
 * fetches). The card therefore understates rather than cries wolf — a clean
 * card is not a promise that the post will publish, but a flagged one is
 * always really broken.
 */
export function hasVisibleProblem(
  post: Post,
  /**
   * The post's account resolution (`usePublishingAccount`) — the same shape
   * `getTransitionBlockers` takes, because it must be the same rule: the
   * server only refuses to schedule when the choice is ambiguous or the
   * chosen account is gone. An empty `social_account_id` on a single-account
   * platform auto-resolves and publishes fine, so it is not a problem to flag.
   */
  account: Pick<PublishingAccountResolution, 'ambiguous' | 'mismatched'>,
  /**
   * The post's resolved platform — the same `usePlatformCatalog().resolve` the
   * editor uses. A card cannot look this up itself since CON-292: the sqid on
   * the post only addresses a row, and translating one needs the platform list.
   *
   * A caller that has not loaded that list yet passes `undefined` and gets a
   * mark. That is the right way round for this function — it understates by
   * design, but "no channel" is the one gap it has always been willing to flag,
   * and a card that settles a beat later is better than one that stays silent
   * about a post that cannot publish.
   */
  platform: PlatformInfo | undefined,
): boolean {
  // The publish already went wrong, or the window passed without it going out.
  if (post.status === 'failed' || post.status === 'not_published') return true
  // Nothing can publish without a channel, a shape to publish in, and an
  // account resolution the server would accept.
  if (!platform) return true
  // An empty post type is not a gap: it is Auto, the default state of a draft,
  // and the card has no way to resolve it — the answer needs the attachments,
  // which the list payload does not carry. So there is no mark for it: the card
  // understates by design (see the doc comment), and the editor's checks bar is
  // where an unresolvable one is reported.
  if (account.ambiguous || account.mismatched) return true
  return false
}

export function worstStatus(checks: PostCheck[]): CheckStatus {
  if (checks.some((c) => c.status === 'fail')) return 'fail'
  if (checks.some((c) => c.status === 'warn')) return 'warn'
  if (checks.some((c) => c.status === 'pending')) return 'pending'
  return 'pass'
}

/**
 * What the expanded checks list actually draws.
 *
 * A passing check is not automatically worth a row. `Platform → LinkedIn` and
 * `Post type → Text post` restate two settings the user picked in the bar
 * directly above; `Copy` passes with no detail at all, so it renders as a tick
 * beside a bare word. Listed in full, a healthy post produced four rows of
 * which one — the character count — said anything.
 *
 * So a passing platform and post type fold into the `heading` over the list —
 * they are what the remaining rows are measured *against*, not results — and a
 * passing check with nothing to report is dropped. Both keep their rows the
 * moment they stop passing, because then they carry the only thing worth
 * reading: *why*. Nothing that fails or warns is ever folded or hidden.
 */
export type ChecksDisplay = {
  /** e.g. `LinkedIn Text post requirements`. Never empty — see `heading()`. */
  heading: string
  rows: PostCheck[]
}

/** The ids whose passing value is context for the other checks, not a check. */
const CONTEXT_IDS = ['platform', 'post-type'] as const

/**
 * Nothing has been chosen for the rules to come from yet.
 *
 * The checks still evaluate — character limits and post-type structure fall
 * back to defaults — but every answer they give is provisional, and the list
 * would be reporting a made-up platform's rules as this post's. So the bar
 * says the one useful thing instead, and shows nothing else.
 */
export function awaitingPlatform(checks: PostCheck[]): boolean {
  return checks.some((c) => c.id === 'platform' && c.status === 'fail')
}

/**
 * Names whose rules the list is applying. Falls back to the generic form while
 * either setting is unpicked, so the heading is never half a sentence — the
 * rows underneath will be saying which setting is missing anyway.
 */
function heading(
  t: TFunction,
  platform: string | null,
  postType: string | null,
): string {
  if (platform && postType)
    return t('posts.editor.checks.heading.full', { platform, postType })
  if (platform) return t('posts.editor.checks.heading.platform', { platform })
  return t('posts.editor.checks.heading.generic')
}

export function foldChecks(t: TFunction, checks: PostCheck[]): ChecksDisplay {
  let platform: string | null = null
  let postType: string | null = null
  const rows: PostCheck[] = []

  for (const check of checks) {
    const foldable = (CONTEXT_IDS as readonly string[]).includes(check.id)
    if (check.status === 'pass' && foldable) {
      if (check.detail) {
        if (check.id === 'platform') platform = check.detail
        else postType = check.detail
      }
      continue
    }
    // A tick against a label with nothing beside it tells the reader only that
    // a check they can't see the result of went the right way.
    if (check.status === 'pass' && !check.detail) continue
    rows.push(check)
  }

  return { heading: heading(t, platform, postType), rows }
}

/**
 * The one line the collapsed checks bar shows.
 *
 * Only the passing case names *platform requirements*, and it says so because
 * since CON-183 the bar carries the quality score too: "everything checks out"
 * would claim the writing was fine as well. When something is wrong the string
 * is just the work — `2 issues to fix`. Restating the verdict in front of it
 * ("doesn't meet platform requirements — 2 issues to fix") spends the widest
 * part of the line on the half the reader can already see from the icon, and
 * pushes the count, which is the actionable part, toward the truncation.
 *
 * Quality deliberately cannot reach this string. A post that has never been
 * assessed is the default state of every new post, and it must not look
 * broken; a weak score is advice, not a blocker, and dressing it as one would
 * teach the user to ignore the icon that also means "this will be rejected".
 */
export function checksSummary(t: TFunction, checks: PostCheck[]): string {
  // Before anything else: every other requirement is a rule *of* a platform,
  // so counting them against no platform would report a number that changes
  // the moment one is picked, from rules that were never this post's.
  if (awaitingPlatform(checks))
    return t('posts.editor.checks.summary.noPlatform')

  const overall = worstStatus(checks)
  if (overall === 'pending') return t('posts.editor.checks.summary.pending')

  const failing = checks.filter((c) => c.status === 'fail').length
  const warning = checks.filter((c) => c.status === 'warn').length

  if (failing > 0) {
    return warning > 0
      ? t('posts.editor.checks.summary.toFixAndLook', {
          ...counted(failing),
          more: formatNumber(warning),
        })
      : t('posts.editor.checks.summary.toFix', counted(failing))
  }
  if (warning > 0) {
    return t('posts.editor.checks.summary.toLook', counted(warning))
  }
  return t('posts.editor.checks.summary.met')
}
