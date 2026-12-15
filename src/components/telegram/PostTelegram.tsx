import { useTranslation } from 'react-i18next'
import {
  ArrowsClockwiseIcon,
  PencilSimpleIcon,
  ScissorsIcon,
  TrashIcon,
  WarningCircleIcon,
} from '@phosphor-icons/react'
import { Button } from '@/components/ui/button'
import { ModalContainer } from '@/components/ui/modal'
import { cn } from '@/lib'
import { formatNumber } from '@/lib/intl'
import { untilLabel } from '@/lib/telegramPost'

/**
 * What a Telegram post's page says that no other network's does (CON-592):
 * the counter against the caption and text limits, the live-edit notice, the
 * delete confirmation, and the failure a removed bot leaves behind.
 */

/**
 * `used / limit` under the body, and once it is over, the notice that blocks
 * scheduling with the two ways out: have the assistant shorten it, or let
 * the photos go without text. The limit is the post type's own from
 * `/post-type-rules` — 4,096 for a text message, 1,024 once media makes the
 * text a caption — so the counter changes as media comes and goes.
 */
export function TelegramCounter({
  length,
  limit,
  caption,
  readOnly,
  onShorten,
  shortening,
  onDropText,
}: {
  length: number
  /** `undefined` while the rules load. */
  limit: number | null | undefined
  /** Media is attached: the text goes out as a caption. */
  caption: boolean
  readOnly: boolean
  onShorten: (limit: number) => void
  shortening: boolean
  onDropText?: () => void
}) {
  const { t } = useTranslation()
  if (limit == null) return null
  const over = length - limit
  return (
    <div className="mt-4 flex flex-col gap-3">
      <div className="flex items-center justify-between gap-4 text-xs text-tertiary-foreground">
        <span>
          {caption
            ? t('telegram.editor.counterCaption')
            : t('telegram.editor.counterText', {
                caption: formatNumber(1024),
              })}
        </span>
        <span
          className={cn(
            'shrink-0 font-mono tabular-nums',
            over > 0 && 'text-destructive',
          )}
          aria-live="polite"
        >
          {formatNumber(length)} / {formatNumber(limit)}
        </span>
      </div>
      {over > 0 && !readOnly && (
        <div
          role="alert"
          className="flex flex-col gap-2 border-l-2 border-destructive bg-secondary px-3 py-2.5 text-sm"
        >
          <p className="font-medium text-destructive">
            {caption
              ? t('telegram.editor.overCaptionTitle', {
                  over: formatNumber(over),
                })
              : t('telegram.editor.overTextTitle', {
                  over: formatNumber(over),
                })}
          </p>
          <p className="text-secondary-foreground">
            {caption
              ? t('telegram.editor.overCaptionBody', {
                  limit: formatNumber(limit),
                })
              : t('telegram.editor.overTextBody', {
                  limit: formatNumber(limit),
                })}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              variant="defaultInverted"
              loading={shortening}
              onClick={() => onShorten(limit)}
            >
              <ScissorsIcon />
              <span>{t('telegram.editor.shorten')}</span>
            </Button>
            {caption && onDropText && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={onDropText}
              >
                {t('telegram.editor.dropText')}
              </Button>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

/** Over the body while a published post is being edited in its chat. */
export function LiveEditNotice({ chat }: { chat: string }) {
  const { t } = useTranslation()
  return (
    <div
      role="status"
      className="flex gap-2 border-l-2 border-accent bg-secondary px-3 py-2.5 text-sm"
    >
      <PencilSimpleIcon className="mt-0.5 size-4 shrink-0" aria-hidden />
      <div>
        <p className="font-medium">
          {t('telegram.live.noticeTitle', { chat })}
        </p>
        <p className="text-secondary-foreground">
          {t('telegram.live.noticeBody')}
        </p>
      </div>
    </div>
  )
}

/** "Delete from Telegram?" — what goes, what stays, and until when. */
export function DeleteFromTelegramDialog({
  open,
  chat,
  until,
  pending,
  onClose,
  onConfirm,
}: {
  open: boolean
  chat: string
  until: string | undefined
  pending: boolean
  onClose: () => void
  onConfirm: () => void
}) {
  const { t } = useTranslation()
  return (
    <ModalContainer
      isOpen={open}
      onClose={onClose}
      title={t('telegram.live.deleteTitle')}
      size="default"
    >
      <div className="flex flex-col gap-4 text-sm">
        <p>{t('telegram.live.deleteBody', { chat })}</p>
        {until && (
          <div className="bg-secondary px-3 py-2.5">
            <p className="font-medium">
              {t('telegram.live.deleteWindowTitle')}
            </p>
            <p className="text-secondary-foreground">
              {t('telegram.live.deleteWindowBody', {
                time: untilLabel(until),
              })}
            </p>
          </div>
        )}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            {t('telegram.live.keep')}
          </Button>
          <Button
            type="button"
            variant="destructiveInverted"
            loading={pending}
            onClick={onConfirm}
          >
            <TrashIcon />
            <span>{t('telegram.live.confirmDelete')}</span>
          </Button>
        </div>
      </div>
    </ModalContainer>
  )
}

/** The tag a post deleted from its chat carries, in the bar and in lists. */
export function DeletedFromTelegramTag({ className }: { className?: string }) {
  const { t } = useTranslation()
  return (
    <span
      className={cn(
        'inline-flex h-5 shrink-0 items-center gap-1 rounded-full border border-quaternary px-2 text-xs text-tertiary-foreground',
        className,
      )}
    >
      <TrashIcon className="size-3" aria-hidden />
      {t('telegram.live.deleted')}
    </span>
  )
}

/**
 * A post that failed because the bot is no longer an admin of its chat: what
 * happened, the three steps in Telegram that mend it, and Retry — which the
 * server answers by checking the chat again before it sends anything.
 */
export function TelegramFailureNotice({
  chat,
  bot,
  onRetry,
  retryDisabled = false,
}: {
  chat: string
  bot: string
  onRetry?: () => void
  /** Holds Retry while something else is about to rewrite the post. */
  retryDisabled?: boolean
}) {
  const { t } = useTranslation()
  return (
    <div
      role="status"
      className="flex gap-2 border-l-2 border-warning bg-secondary px-3 py-2.5 text-sm"
    >
      <WarningCircleIcon
        weight="fill"
        className="mt-0.5 size-4 shrink-0 text-warning"
        aria-hidden
      />
      <div className="flex min-w-0 flex-col gap-2">
        <p className="font-medium">{t('telegram.failure.title')}</p>
        <p className="text-secondary-foreground">
          {t('telegram.failure.body', { chat })}
        </p>
        <ol className="list-decimal pl-5 text-secondary-foreground">
          <li>{t('telegram.failure.step1', { chat })}</li>
          <li>{t('telegram.failure.step2', { bot })}</li>
          <li>{t('telegram.failure.step3')}</li>
        </ol>
        {onRetry && (
          <div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={retryDisabled}
              onClick={onRetry}
            >
              <ArrowsClockwiseIcon />
              <span>{t('telegram.failure.retry')}</span>
            </Button>
          </div>
        )}
      </div>
    </div>
  )
}
