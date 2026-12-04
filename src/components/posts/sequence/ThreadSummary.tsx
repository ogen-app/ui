import { useTranslation } from 'react-i18next'
import { WarningCircleIcon } from '@phosphor-icons/react'

import { cn } from '@/lib/styles'
import { counted, formatNumber } from '@/lib/intl'
import type { ThreadPlan } from '@/lib/threadSequence'
import { TextButton } from '@/components/ui/text-button'

type Props = {
  plan: ThreadPlan<unknown>
  /** The platform's name, as the post's header names it. */
  platform: string
  /**
   * The body has moved on and the server has not answered about it yet. The
   * summary is dimmed rather than replaced: a count that flickers back to
   * "working it out" on every keystroke is harder to read than one that is
   * briefly a keystroke behind.
   */
  stale?: boolean
  /** Asks the server for the split again — offered when asking failed. */
  onRetry?: () => void
}

/**
 * What the thread will publish as, beside the post's title (CON-584): "3 posts
 * · X · 280 characters each", and how many of them are over the limit.
 *
 * It replaces the note that sat under the editor (CON-284/556): the posts are
 * numbered in the editor itself now, so what is left to say is the total and
 * the rule — and, when there is no split to report, why not. Every number is
 * off the server's own split, so it is a report rather than a prediction.
 *
 * Deliberately not an `<Explainer>`: it carries a count and a verdict, and an
 * Explainer can be dismissed for good.
 */
export function ThreadSummary({ plan, platform, stale, onRetry }: Props) {
  const { t } = useTranslation()

  const retry = onRetry && (
    <TextButton onClick={onRetry}>{t('posts.sequence.retry')}</TextButton>
  )

  switch (plan.state) {
    case 'pending':
      return <Line>{t('posts.sequence.splitPending')}</Line>
    case 'empty':
      return <Line>{t('posts.sequence.splitEmpty')}</Line>
    case 'noPlatform':
      return <Line>{t('posts.sequence.splitNoPlatform')}</Line>
    case 'error':
      return (
        <Line warning>
          {t('posts.sequence.splitFailed')} {retry}
        </Line>
      )
    case 'ready':
      break
  }

  // The last split that came back, while asking about the current body
  // failed: kept, dimmed, and said to be what it is.
  const outdated = plan.outdated && (
    <>
      {' '}
      <span className="text-warning">
        {t('posts.sequence.splitOutdated')}
      </span>{' '}
      {retry}
    </>
  )
  const dim = stale || plan.outdated

  if (plan.overflowed) {
    return (
      <Line warning stale={dim} keep={outdated}>
        {t('posts.sequence.splitOverflow', { max: plan.maxPosts ?? 0 })}
      </Line>
    )
  }

  // One post is not a thread yet: it publishes as a post.
  if (plan.posts.length === 1) {
    return (
      <Line stale={dim} keep={outdated}>
        {t('posts.sequence.splitSingle')}
      </Line>
    )
  }

  const over = plan.posts.filter((p) => p.issues.includes('too-long')).length
  const total = t('posts.sequence.summary.posts', counted(plan.posts.length))
  const rule =
    plan.charLimit === null
      ? t('posts.sequence.summary.noLimit', { posts: total, platform })
      : t('posts.sequence.summary.limit', {
          posts: total,
          platform,
          limit: formatNumber(plan.charLimit),
        })
  return (
    <Line stale={dim} keep={outdated}>
      {rule}
      {over > 0 && (
        <span className="text-warning">
          {t('posts.sequence.summary.over', counted(over))}
        </span>
      )}
    </Line>
  )
}

function Line({
  warning,
  stale,
  keep,
  children,
}: {
  warning?: boolean
  stale?: boolean
  /** Said after the line at full strength, however dimmed the line is. */
  keep?: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <p
      className={cn(
        'text-xs',
        warning
          ? 'flex items-start gap-2 text-warning'
          : 'text-secondary-foreground',
      )}
    >
      {warning && (
        <WarningCircleIcon weight="fill" className="mt-0.5 size-3.5 shrink-0" />
      )}
      <span>
        <span className={cn(stale && 'opacity-50 transition-opacity')}>
          {children}
        </span>
        {keep}
      </span>
    </p>
  )
}
