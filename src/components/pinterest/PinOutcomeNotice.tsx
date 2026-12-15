import { useTranslation } from 'react-i18next'
import {
  ArrowsClockwiseIcon,
  InfoIcon,
  SparkleIcon,
  WarningCircleIcon,
} from '@phosphor-icons/react'
import { Button } from '@/components/ui/button'
import { linkDomain, PINS_PER_DAY } from '@/lib/pinterest'
import { cn } from '@/lib'
import type { Post } from '@/types/posts'
import { pinFailureCode } from './pinRules'

export type PinOutcomeActions = {
  onEditLink: () => void
  onRetry?: () => void
  /** Holds Retry while something else is about to rewrite the post. */
  retryDisabled?: boolean
  onPickBoard: () => void
  onAnotherTime: () => void
  onRewriteTitle?: () => void
}

/**
 * Why Pinterest refused a pin, and the next step (CON-591 board 6 C), at the
 * top of the writing column where the generic failure line would be. Keyed
 * by the code the publish worker classified Zernio's answer into; anything
 * else falls back to that line.
 */
export function PinOutcomeNotice({
  post,
  handle,
  boardName,
  actions,
}: {
  post: Post
  handle?: string
  boardName?: string
  actions: PinOutcomeActions
}) {
  const { t } = useTranslation()
  const code = pinFailureCode(post)
  if (!code) return null
  const domain = linkDomain(post.cta_url ?? '') || post.cta_url

  switch (code) {
    case 'link_unreachable':
      return (
        <Notice
          tone="error"
          title={t('pinterest.outcome.linkUnreachable.title')}
          body={t('pinterest.outcome.linkUnreachable.body', { domain })}
        >
          <Button
            type="button"
            size="sm"
            variant="defaultInverted"
            onClick={actions.onEditLink}
          >
            {t('pinterest.outcome.editLink')}
          </Button>
          {actions.onRetry && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={actions.retryDisabled}
              onClick={actions.onRetry}
            >
              <ArrowsClockwiseIcon />
              <span>{t('pinterest.outcome.retry')}</span>
            </Button>
          )}
        </Notice>
      )
    case 'link_invalid':
      return (
        <Notice
          tone="error"
          title={t('pinterest.outcome.linkInvalid.title')}
          body={t('pinterest.outcome.linkInvalid.body')}
        >
          <Button
            type="button"
            size="sm"
            variant="defaultInverted"
            onClick={actions.onEditLink}
          >
            {t('pinterest.outcome.editLink')}
          </Button>
        </Notice>
      )
    case 'board_missing':
    case 'board_required':
      return (
        <Notice
          tone="error"
          title={
            code === 'board_missing'
              ? t('pinterest.outcome.boardMissing.title')
              : t('pinterest.outcome.boardRequired.title')
          }
          body={
            code === 'board_required'
              ? t('pinterest.outcome.boardRequired.body')
              : boardName && handle
                ? t('pinterest.outcome.boardMissing.body', {
                    board: boardName,
                    handle,
                  })
                : t('pinterest.outcome.boardMissing.bodyUnnamed')
          }
        >
          <Button
            type="button"
            size="sm"
            variant="defaultInverted"
            onClick={actions.onPickBoard}
          >
            {t('pinterest.outcome.pickBoard')}
          </Button>
        </Notice>
      )
    case 'daily_limit':
      return (
        <Notice
          tone="warn"
          title={t('pinterest.outcome.dailyLimit.title')}
          body={
            handle
              ? t('pinterest.outcome.dailyLimit.body', {
                  handle,
                  count: PINS_PER_DAY,
                })
              : t('pinterest.outcome.dailyLimit.bodyUnnamed', {
                  count: PINS_PER_DAY,
                })
          }
        >
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={actions.onAnotherTime}
          >
            {t('pinterest.outcome.anotherTime')}
          </Button>
        </Notice>
      )
    case 'duplicate_content':
      return (
        <Notice
          tone="warn"
          title={t('pinterest.outcome.duplicate.title')}
          body={t('pinterest.outcome.duplicate.body')}
        >
          {actions.onRewriteTitle && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={actions.onRewriteTitle}
            >
              <SparkleIcon />
              <span>{t('pinterest.outcome.rewriteTitle')}</span>
            </Button>
          )}
        </Notice>
      )
  }
}

/** Under a published pin: what can't change on Pinterest any more. */
export function PinEditingNote() {
  const { t } = useTranslation()
  return (
    <Notice
      tone="info"
      title={t('pinterest.outcome.editing.title')}
      body={t('pinterest.outcome.editing.body')}
    />
  )
}

function Notice({
  tone,
  title,
  body,
  children,
}: {
  tone: 'error' | 'warn' | 'info'
  title: string
  body: string
  children?: React.ReactNode
}) {
  const Icon = tone === 'info' ? InfoIcon : WarningCircleIcon
  return (
    <div
      role={tone === 'info' ? 'note' : 'alert'}
      className="flex items-start gap-3 rounded-md border border-border bg-primary px-4 py-3 text-sm"
    >
      <Icon
        weight={tone === 'info' ? 'regular' : 'fill'}
        className={cn(
          'mt-0.5 size-4 shrink-0',
          tone === 'error'
            ? 'text-destructive'
            : tone === 'warn'
              ? 'text-warning'
              : 'text-info',
        )}
      />
      <div className="flex min-w-0 flex-col gap-1">
        <p className="font-medium">{title}</p>
        <p>{body}</p>
        {children && (
          <div className="flex flex-wrap gap-2 pt-1">{children}</div>
        )}
      </div>
    </div>
  )
}
