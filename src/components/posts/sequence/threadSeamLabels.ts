import type { TFunction } from 'i18next'
import { counted, formatNumber } from '@/lib/intl'
import { seamNeedle, seamTail } from '@/lib/threadSeams'
import type { ThreadPlan } from '@/lib/threadSequence'
import type { ThreadSeamInput } from '@/components/posts/editor/threadSeamPlugin'

/**
 * The editor's seams for a thread's plan, worded (CON-557): one per post,
 * saying which post it opens, its length against the limit and the files it
 * carries — the same numbers the preview's posts show, off the same plan.
 *
 * `null` when there is nothing to draw: not a thread, no answer yet, or a
 * thread of one, which is a post and needs no seam.
 */
export function threadSeams<T>(
  t: TFunction,
  plan: ThreadPlan<T>,
  { stale, locked }: { stale: boolean; locked: boolean },
): ThreadSeamInput | null {
  if (plan.state !== 'ready' || plan.posts.length < 2) return null
  const total = plan.posts.length
  const limit = plan.charLimit

  return {
    stale: stale || plan.outdated,
    locked,
    breakLabel: t('posts.sequence.seam.breakHere'),
    seams: plan.posts.map((post, i) => {
      const kind =
        i === 0
          ? ('start' as const)
          : plan.posts[i - 1].endsWith === 'auto'
            ? ('auto' as const)
            : ('divider' as const)
      const numbers = {
        n: formatNumber(post.position),
        total: formatNumber(total),
        length: formatNumber(post.count),
        limit: limit === null ? '' : formatNumber(limit),
      }
      const facts = [
        t(
          limit === null
            ? 'posts.sequence.seam.labelNoLimit'
            : 'posts.sequence.seam.label',
          numbers,
        ),
      ]
      if (post.images > 0) {
        facts.push(t('posts.sequence.seam.images', counted(post.images)))
      }
      if (post.videos > 0) {
        facts.push(t('posts.sequence.seam.videos', counted(post.videos)))
      }
      if (kind === 'auto') facts.push(t('posts.sequence.seam.autoBreak'))
      return {
        label: facts.join(' · '),
        aria: t(
          limit === null
            ? 'posts.sequence.seam.ariaNoLimit'
            : 'posts.sequence.seam.aria',
          numbers,
        ),
        // Anything the Checks row would name about this post: the gate's
        // length verdict, a media cap, or a post too short to be meant.
        warn: post.issues.length > 0 || post.runt,
        kind,
        needle: seamNeedle(post.source),
        // Only a length cut needs it: a divider already marks where the post
        // before ends.
        tailBefore:
          kind === 'auto' ? seamTail(plan.posts[i - 1].source) : undefined,
      }
    }),
  }
}
