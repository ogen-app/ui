import type { TFunction } from 'i18next'
import type { PostCheck } from '@/lib/postValidation'
import { isShortLink, linkProblem, type ResolvedBoard } from '@/lib/pinterest'
import { charCount } from '@/lib/socialText'
import { counted, formatDate, formatNumber } from '@/lib/intl'
import type { PostAttachmentWithValidation } from '@/types/attachments'
import type { TextConstraints } from '@/types/campaigns'
import type { Post, PostAdvice } from '@/types/posts'

/**
 * A pin's rows in the Checks tab (CON-591 board 4 A), in two groups:
 *
 * - **Before it can be scheduled** — the rules the server refuses a pin on:
 *   a title (`requires_title`), a link that is https and not a short link
 *   (`link_not_https`, `link_shortened`, `invalid_link`), and a board to go to
 *   (`board_required`, `board_missing`, on the auto-publish edge). Worked out
 *   here as the post is written; the server re-runs each.
 * - **Worth a look** — the server's advice (`GET /advice`), which never
 *   blocks: an image that isn't 2:3, no alt text, no link, and other pins of
 *   the same page close by.
 *
 * Both come back as ordinary `PostCheck`s, so the badge, the Health summary
 * and the status buttons count them like any other — the ids say which group.
 */

export const PIN_BLOCK = 'pin-block-'
export const PIN_ADVICE = 'pin-advice-'

export type PinCheckActions = {
  /** Writes a link over the post's — "Use the full address". */
  useLink: (url: string) => void
  pickBoard: () => void
  crop: (attachment: PostAttachmentWithValidation) => void
  keepShape: (attachmentId: string) => void
  writeAltText: (attachment: PostAttachmentWithValidation) => void
  addLink: () => void
  /** Moves the pin to `iso`, the spacing suggestion. */
  moveTo: (iso: string) => void
  /** Asks for the account's boards again after a failed load. */
  retryBoards?: () => void
}

export type PinCheckInput = {
  post: Post
  constraints: TextConstraints | undefined
  /** `null` while no account is resolved. */
  board: ResolvedBoard | null
  /** The account's board list is loading. */
  boardPending: boolean
  /** The account's board list failed to load, so the board is unverified. */
  boardFailed?: boolean
  /** The pin goes out by itself, which is when the server needs a board. */
  autoPublish: boolean
  handle?: string
  /** Where the link ended up, from the link preview, for "Use …". */
  finalUrl?: string
  advice: PostAdvice[]
  attachments: PostAttachmentWithValidation[]
  /** Attachments whose shape the author said to keep. */
  keptShape: ReadonlySet<string>
  /** Where spacing the pin out would put it, when there is a suggestion. */
  spacedTo: string | null
  locked: boolean
  actions: PinCheckActions
}

export function pinChecks(t: TFunction, input: PinCheckInput): PostCheck[] {
  return [...blocks(t, input), ...adviceRows(t, input)]
}

function blocks(t: TFunction, input: PinCheckInput): PostCheck[] {
  const { post, constraints, board, actions, locked } = input
  const rows: PostCheck[] = []

  if (constraints?.requires_title) {
    const title = (post.title ?? '').trim()
    const max = constraints.max_title_chars || 0
    rows.push(
      title
        ? {
            id: `${PIN_BLOCK}title`,
            label: t('pinterest.checks.title'),
            status: 'pass',
            detail: max
              ? t('pinterest.checks.titleOk', {
                  length: formatNumber(charCount(title)),
                  max: formatNumber(max),
                })
              : undefined,
          }
        : {
            id: `${PIN_BLOCK}title`,
            label: t('pinterest.checks.title'),
            status: 'fail',
            detail: t('pinterest.checks.titleMissing'),
            problem: {
              text: t('pinterest.checks.advice.problems.titleMissing'),
            },
          },
    )
  }

  // No board row until an account is known: which board is a question about
  // the account, and the account's own row is asking it.
  if (input.autoPublish && board) {
    if (input.boardFailed) {
      rows.push({
        id: `${PIN_BLOCK}board-unknown`,
        label: t('pinterest.checks.board'),
        status: 'warn',
        detail: t('pinterest.boards.failed'),
        action: actions.retryBoards
          ? { label: t('pinterest.boards.retry'), run: actions.retryBoards }
          : undefined,
      })
    } else if (input.boardPending) {
      rows.push({
        id: `${PIN_BLOCK}board`,
        label: t('pinterest.checks.board'),
        status: 'pending',
        detail: t('pinterest.boards.loading'),
      })
    } else if (board.missing || !board.id) {
      rows.push({
        id: `${PIN_BLOCK}board`,
        label: t('pinterest.checks.board'),
        status: 'fail',
        detail: board.missing
          ? t('pinterest.checks.boardMissing', {
              name: board.name || t('pinterest.board.label'),
            })
          : t('pinterest.checks.boardNone'),
        problem: { text: t('pinterest.checks.advice.problems.board') },
        action: locked
          ? undefined
          : { label: t('pinterest.checks.pickBoard'), run: actions.pickBoard },
      })
    } else {
      rows.push({
        id: `${PIN_BLOCK}board`,
        label: t('pinterest.checks.board'),
        status: 'pass',
        detail: input.handle
          ? t('pinterest.checks.boardOk', {
              board: board.name,
              handle: input.handle,
            })
          : t('pinterest.checks.boardOkNoHandle', { board: board.name }),
      })
    }
  }

  const link = (post.cta_url ?? '').trim()
  const problem = constraints?.destination_link ? linkProblem(link) : null
  if (problem) {
    // A short link the preview followed somewhere else: that address is the
    // fix, one press away.
    const full =
      problem === 'link_shortened' &&
      input.finalUrl &&
      input.finalUrl !== link &&
      !isShortLink(input.finalUrl)
        ? input.finalUrl
        : null
    rows.push({
      id: `${PIN_BLOCK}link`,
      label:
        problem === 'link_shortened'
          ? t('pinterest.checks.shortLinkTitle')
          : t('pinterest.checks.link'),
      status: 'fail',
      detail:
        problem === 'invalid_link'
          ? t('pinterest.checks.linkInvalid')
          : problem === 'link_not_https'
            ? t('pinterest.checks.linkNotHttps')
            : t('pinterest.checks.linkShortened', { url: link }),
      problem: { text: t('pinterest.checks.advice.problems.link') },
      action:
        full && !locked
          ? {
              label: t('pinterest.checks.useFull', { url: full }),
              run: () => actions.useLink(full),
            }
          : undefined,
    })
  }
  return rows
}

function adviceRows(t: TFunction, input: PinCheckInput): PostCheck[] {
  const { advice, attachments, actions, locked } = input
  const rows: PostCheck[] = []
  const byId = new Map(attachments.map((a) => [a.id, a]))
  for (const [i, a] of advice.entries()) {
    const attachment = a.attachment_id ? byId.get(a.attachment_id) : undefined
    switch (a.code) {
      case 'image_not_2_3': {
        if (a.attachment_id && input.keptShape.has(a.attachment_id)) break
        const known =
          attachment && attachment.width > 0 && attachment.height > 0
        rows.push({
          id: `${PIN_ADVICE}shape-${a.attachment_id ?? i}`,
          label: t('pinterest.checks.advice.imageTitle'),
          status: 'warn',
          detail: known
            ? t('pinterest.checks.advice.image', {
                width: attachment.width,
                height: attachment.height,
              })
            : t('pinterest.checks.advice.imageUnknown'),
          action:
            attachment && !locked
              ? {
                  label: t('pinterest.checks.advice.crop'),
                  run: () => actions.crop(attachment),
                }
              : undefined,
          secondaryAction:
            a.attachment_id && !locked
              ? {
                  label: t('pinterest.checks.advice.keep'),
                  run: () => actions.keepShape(a.attachment_id as string),
                }
              : undefined,
        })
        break
      }
      case 'alt_text_missing':
        rows.push({
          id: `${PIN_ADVICE}alt-${a.attachment_id ?? i}`,
          label: t('pinterest.checks.advice.altTitle'),
          status: 'warn',
          detail: t('pinterest.checks.advice.alt'),
          action:
            attachment && !locked
              ? {
                  label: t('pinterest.checks.advice.writeAlt'),
                  run: () => actions.writeAltText(attachment),
                }
              : undefined,
        })
        break
      case 'link_missing':
        rows.push({
          id: `${PIN_ADVICE}link`,
          label: t('pinterest.checks.advice.linkTitle'),
          status: 'warn',
          detail: t('pinterest.checks.advice.link'),
          action: locked
            ? undefined
            : {
                label: t('pinterest.checks.advice.addLink'),
                run: actions.addLink,
              },
        })
        break
      case 'link_repeated': {
        const spacedTo = input.spacedTo
        rows.push({
          id: `${PIN_ADVICE}repeated`,
          label: t(
            'pinterest.checks.advice.repeatedTitle',
            counted(a.count ?? 1),
          ),
          status: 'warn',
          detail: t('pinterest.checks.advice.repeated'),
          action:
            spacedTo && !locked
              ? {
                  label: t('pinterest.checks.advice.spaceOut', {
                    date: formatDate(spacedTo, {
                      weekday: 'short',
                      month: 'short',
                      day: 'numeric',
                    }),
                  }),
                  run: () => actions.moveTo(spacedTo),
                }
              : undefined,
        })
        break
      }
      default:
        // A code this build predates: the server's own sentence.
        rows.push({
          id: `${PIN_ADVICE}${a.code}-${i}`,
          label: a.message,
          status: 'warn',
        })
    }
  }
  return rows
}

/** Keeping a picture's shape, remembered in this browser per post and file. */
const KEEP_KEY = 'ogen.pinterest.keepShape'

export function readKeptShapes(postId: string): Set<string> {
  try {
    const raw = localStorage.getItem(`${KEEP_KEY}.${postId}`)
    const parsed: unknown = raw ? JSON.parse(raw) : []
    return new Set(
      Array.isArray(parsed)
        ? parsed.filter((s): s is string => typeof s === 'string')
        : [],
    )
  } catch {
    return new Set()
  }
}

export function writeKeptShapes(postId: string, ids: ReadonlySet<string>) {
  try {
    localStorage.setItem(`${KEEP_KEY}.${postId}`, JSON.stringify([...ids]))
  } catch {
    // A browser that keeps nothing shows the advice again next time.
  }
}
