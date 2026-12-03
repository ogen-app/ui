import { useTranslation } from 'react-i18next'
import { WarningCircleIcon } from '@phosphor-icons/react'

import { cn } from '@/lib/styles'
import type { ThreadPlan } from '@/lib/threadSequence'
import { TextButton } from '@/components/ui/text-button'

type Props = {
  plan: ThreadPlan<unknown>
  /**
   * The body has moved on and the server has not answered about it yet. The
   * note is dimmed rather than replaced: a count that flickers back to
   * "working it out" on every keystroke is harder to read than one that is
   * briefly a keystroke behind.
   */
  stale?: boolean
  /** Asks the server for the split again — offered when asking failed. */
  onRetry?: () => void
}

/**
 * What the body will actually publish as, under the editor (CON-284).
 *
 * Deliberately **not** an `<Explainer>`. It carries a count and a verdict, and
 * an Explainer can be dismissed for good — the teaching about dividers lives
 * in one above the editor, and this line has to survive its dismissal because
 * it is the only place on the screen that says the body just became six posts
 * instead of five.
 *
 * It is also the only feedback the split gets in the editor itself: the
 * document stays one Markdown body, exactly as every other post type, so the
 * chain is summarised here in a sentence and drawn in full in the preview.
 *
 * Every number in here came off the server's own split (CON-284 R2), so the
 * sentence is a report rather than a prediction. When there is no split to
 * report it says why — nothing written yet, no platform, or a request that
 * failed — rather than "working it out" for good (CON-556).
 */
export function ThreadSplitNote({ plan, stale, onRetry }: Props) {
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

  if (plan.overflowed) {
    return (
      <Line warning stale={stale || plan.outdated} keep={outdated}>
        {t('posts.sequence.splitOverflow', { max: plan.maxPosts ?? 0 })}
      </Line>
    )
  }

  // Nothing was broken, so naming the rule that would have done it says the
  // note did work it did not do — "broken at your dividers" over a body with
  // none. One post is the whole verdict.
  if (plan.posts.length === 1) {
    return (
      <Line stale={stale || plan.outdated} keep={outdated}>
        {t('posts.sequence.splitSingle')}
      </Line>
    )
  }

  // Two sentences, and which one is true is the split's own mode rather than
  // anything counted here: a body with a divider line in it is broken exactly
  // where the author said, and one without is packed to the ceiling.
  return (
    <Line stale={stale || plan.outdated} keep={outdated}>
      {plan.rule === 'divider'
        ? t('posts.sequence.splitByDivider', { count: plan.posts.length })
        : t('posts.sequence.splitByLimit', {
            count: plan.posts.length,
            // Auto mode only ever produces more than one message when the
            // server had a ceiling to pack to — without one `SplitThread`
            // returns the whole body as a single segment — so this branch
            // always has a limit to name.
            limit: plan.charLimit ?? 0,
          })}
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
        'mt-3 text-xs',
        warning
          ? 'flex items-start gap-2 text-warning'
          : 'text-tertiary-foreground',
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
