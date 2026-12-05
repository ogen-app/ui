import type { TFunction } from 'i18next'
import { counted, formatNumber } from '@/lib/intl'
import { seamNeedle, seamTail } from '@/lib/threadSeams'
import type { ThreadPlan } from '@/lib/threadSequence'
import {
  attachmentDisplayUrl,
  attachmentKind,
  type PostAttachment,
} from '@/types/attachments'
import type {
  ThreadLineInput,
  ThreadLineWords,
} from '@/components/posts/editor/threadLinePlugin'

/**
 * Every word the thread line shows (CON-584), off the catalogue. Functions
 * rather than strings where a number goes in, because the plugin numbers the
 * posts itself — it draws posts the server has not counted yet.
 */
export function threadLineWords(t: TFunction): ThreadLineWords {
  const number = (n: number | null) => (n === null ? '' : formatNumber(n))
  return {
    count: (length, limit) =>
      limit === null
        ? t('posts.sequence.line.countNoLimit', { length: number(length) })
        : t('posts.sequence.line.count', {
            length: number(length),
            limit: number(limit),
          }),
    aria: (n, total, length, limit) =>
      length === null
        ? t('posts.sequence.line.ariaNoCount', {
            n: number(n),
            total: number(total),
          })
        : limit === null
          ? t('posts.sequence.line.ariaNoLimit', {
              n: number(n),
              total: number(total),
              length: number(length),
            })
          : t('posts.sequence.line.aria', {
              n: number(n),
              total: number(total),
              length: number(length),
              limit: number(limit),
            }),
    shownInFeed: t('posts.sequence.line.shownInFeed'),
    addMedia: t('posts.sequence.line.addMedia'),
    moveUp: t('posts.sequence.line.moveUp'),
    moveDown: t('posts.sequence.line.moveDown'),
    merge: (n) => t('posts.sequence.line.merge', { n: number(n) }),
    addHere: t('posts.sequence.line.addHere'),
    addEnd: t('posts.sequence.line.addEnd'),
    autoBreak: t('posts.sequence.line.autoBreak'),
    keepBreak: t('posts.sequence.line.keepBreak'),
    over: (by) => t('posts.sequence.line.over', counted(by)),
    splitAfter: (words) => t('posts.sequence.line.splitAfter', { words }),
    empty: t('posts.sequence.line.empty'),
    write: (n) => t('posts.sequence.line.write', { n: number(n) }),
    file: (name, n) => t('posts.sequence.line.file', { name, n: number(n) }),
    image: t('posts.sequence.line.image'),
  }
}

/**
 * The editor's thread line for a thread's plan: one entry per post the server
 * split it into, with its count, its verdict and the files it carries — the
 * same numbers the preview's posts show, off the same plan.
 *
 * `null` when there is nothing to draw: not a thread, or no answer yet. A
 * thread of one is drawn — it is where a thread starts, and the line's
 * "Add a post" is how the second post is made.
 */
export function threadLineInput(
  plan: ThreadPlan<PostAttachment>,
  words: ThreadLineWords,
  t: TFunction,
  { stale, locked }: { stale: boolean; locked: boolean },
): ThreadLineInput | null {
  if (plan.state !== 'ready' || plan.posts.length === 0) return null
  const limit = plan.charLimit

  return {
    stale: stale || plan.outdated,
    locked,
    limit,
    words,
    posts: plan.posts.map((post, i) => {
      const kind =
        i === 0
          ? ('start' as const)
          : plan.posts[i - 1].endsWith === 'auto'
            ? ('auto' as const)
            : ('divider' as const)
      const media: string[] = []
      if (post.images > 0) {
        media.push(t('posts.sequence.line.images', counted(post.images)))
      }
      if (post.videos > 0) {
        media.push(t('posts.sequence.line.videos', counted(post.videos)))
      }
      return {
        kind,
        needle: seamNeedle(post.source),
        // Only a length cut needs it: a divider already marks where the post
        // before ends.
        tailBefore:
          kind === 'auto' ? seamTail(plan.posts[i - 1].source) : undefined,
        count: post.count,
        // Anything the Checks row would name about this post.
        warn: post.issues.length > 0 || post.runt,
        // The server's verdict decides that it is over; the count says by how
        // much.
        overBy:
          post.issues.includes('too-long') && limit !== null
            ? Math.max(0, post.count - limit)
            : 0,
        media,
        // Every file the post carries, including one with nothing to draw —
        // a video whose poster never rendered — which gets a tile naming it:
        // dragging is the only way to move a file to another post (CON-585),
        // so a file left off the line could never be moved.
        thumbs: post.attachments.map((a) => {
          const src = attachmentDisplayUrl(a) ?? null
          return {
            id: a.id,
            src,
            alt: a.alt_text ?? '',
            label: src
              ? ''
              : t(
                  attachmentKind(a.mime_type) === 'video'
                    ? 'posts.media.tile.video'
                    : 'posts.media.tile.noPreview',
                ),
          }
        }),
      }
    }),
  }
}
