import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ThumbsDownIcon, ThumbsUpIcon } from '@phosphor-icons/react'
import { Button } from '@/components/ui/button'
import { ChipButton } from '@/components/ui/chip'
import { Textarea } from '@/components/ui/textarea'
import { useFeedbackConfig } from '@/hooks/useFeedback'
import { cn } from '@/lib'
import {
  clearAssistantRating,
  rateAssistantMessage,
  type AssistantReason,
} from '@/services/api/feedback'
import { useFeedbackStore } from '@/stores/feedbackStore'

const REASONS: readonly AssistantReason[] = [
  'made_up',
  'off_brand',
  'ignored_request',
  'too_long',
  'other',
]

/**
 * Thumbs under an Assistant reply (CON-602, board 3B). Up is saved and says
 * nothing. Down is saved at once too, then asks what went wrong: reasons or a
 * comment turn it into a bug report about this reply. Pressing the chosen
 * thumb again takes the rating back. Hidden when the server turns them off.
 */
export function AssistantThumbs({ messageId }: { messageId: string }) {
  const { data: config } = useFeedbackConfig()
  if (!config?.assistantThumbs) return null
  return <Thumbs messageId={messageId} />
}

function Thumbs({ messageId }: { messageId: string }) {
  const { t } = useTranslation()
  const id = useId()
  const rating = useFeedbackStore((s) => s.ratings[messageId])
  const setRating = useFeedbackStore((s) => s.setRating)
  const [panel, setPanel] = useState<'closed' | 'open' | 'sent'>('closed')
  const [reasons, setReasons] = useState<AssistantReason[]>([])
  const [comment, setComment] = useState('')
  const [failed, setFailed] = useState(false)
  const [busy, setBusy] = useState(false)

  const vote = async (value: 'up' | 'down') => {
    const previous = rating ?? null
    setFailed(false)
    if (previous?.value === value) {
      setRating(messageId, null)
      setPanel('closed')
      try {
        await clearAssistantRating(messageId)
      } catch {
        setRating(messageId, previous)
        setFailed(true)
      }
      return
    }
    setRating(messageId, { value })
    setPanel(value === 'down' ? 'open' : 'closed')
    try {
      setRating(messageId, await rateAssistantMessage(messageId, { value }))
    } catch {
      setRating(messageId, previous)
      setPanel('closed')
      setFailed(true)
    }
  }

  const sendReasons = async () => {
    setBusy(true)
    setFailed(false)
    try {
      const saved = await rateAssistantMessage(messageId, {
        value: 'down',
        reasons,
        comment: comment.trim(),
      })
      setRating(messageId, saved)
      setPanel('sent')
    } catch {
      setFailed(true)
    } finally {
      setBusy(false)
    }
  }

  const thumb = (value: 'up' | 'down') => {
    const on = rating?.value === value
    const ThumbIcon = value === 'up' ? ThumbsUpIcon : ThumbsDownIcon
    const label =
      value === 'up' ? t('feedback.thumbs.up') : t('feedback.thumbs.down')
    return (
      <button
        type="button"
        aria-pressed={on}
        aria-label={label}
        title={label}
        onClick={() => void vote(value)}
        className={cn(
          'flex size-7 items-center justify-center rounded-md outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring',
          on
            ? 'bg-tertiary text-foreground'
            : 'text-tertiary-foreground hover:bg-secondary hover:text-foreground',
        )}
      >
        <ThumbIcon className="size-4" weight={on ? 'fill' : 'regular'} />
      </button>
    )
  }

  const canSend = reasons.length > 0 || comment.trim().length > 0

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-1">
        {thumb('up')}
        {thumb('down')}
        {panel === 'sent' && (
          <span role="status" className="ml-1 text-xs text-tertiary-foreground">
            {rating?.feedbackDisplayId
              ? t('feedback.thumbs.sentAs', { id: rating.feedbackDisplayId })
              : t('feedback.thumbs.sent')}
          </span>
        )}
        {failed && (
          <span role="alert" className="ml-1 text-xs text-negative">
            {t('feedback.thumbs.failed')}
          </span>
        )}
      </div>
      {panel === 'open' && rating?.value === 'down' && (
        <div className="flex flex-col gap-2 rounded-lg border border-quaternary p-3">
          <span id={`${id}-title`} className="text-sm font-medium">
            {t('feedback.thumbs.title')}
          </span>
          <div
            role="group"
            aria-labelledby={`${id}-title`}
            className="flex flex-wrap gap-1.5"
          >
            {REASONS.map((reason) => {
              const on = reasons.includes(reason)
              return (
                <ChipButton
                  key={reason}
                  pressed={on}
                  aria-pressed={on}
                  onClick={() =>
                    setReasons(
                      on
                        ? reasons.filter((r) => r !== reason)
                        : [...reasons, reason],
                    )
                  }
                >
                  {t(`feedback.thumbs.reasons.${reason}`)}
                </ChipButton>
              )
            })}
          </div>
          <Textarea
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            className="min-h-16"
            placeholder={t('feedback.thumbs.comment')}
            aria-label={t('feedback.thumbs.comment')}
          />
          <div className="flex items-center gap-2">
            <Button
              type="button"
              size="xs"
              variant="defaultInverted"
              disabled={!canSend || busy}
              onClick={() => void sendReasons()}
            >
              {t('feedback.thumbs.send')}
            </Button>
            <Button
              type="button"
              size="xs"
              variant="ghost"
              onClick={() => setPanel('closed')}
            >
              {t('feedback.thumbs.skip')}
            </Button>
            <span className="ml-auto text-xs text-tertiary-foreground">
              {t('feedback.thumbs.note')}
            </span>
          </div>
        </div>
      )}
    </div>
  )
}
