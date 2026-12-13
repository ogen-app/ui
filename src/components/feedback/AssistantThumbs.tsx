import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ThumbsDownIcon, ThumbsUpIcon } from '@phosphor-icons/react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { ChipButton } from '@/components/ui/chip'
import { Textarea } from '@/components/ui/textarea'
import { useFeedbackConfig } from '@/hooks/useFeedback'
import { cn } from '@/lib'
import {
  clearAssistantRating,
  rateAssistantMessage,
  type AssistantRating,
  type AssistantReason,
} from '@/services/api/feedback'

const REASONS: readonly AssistantReason[] = [
  'made_up',
  'off_brand',
  'ignored_request',
  'too_long',
  'other',
]

/**
 * A reply's rating as this session last saved it. The API has no read for
 * it, so the cache is filled by the writes alone: a reply loaded from history
 * shows unrated, and voting again simply replaces the saved rating.
 */
const ratingKey = (messageId: string) => ['assistantRating', messageId] as const

/** A write: a vote, a down vote's reasons, or `null` to take it back. */
type RatingWrite = {
  value: 'up' | 'down' | null
  reasons?: AssistantReason[]
  comment?: string
}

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
  const queryClient = useQueryClient()
  const key = ratingKey(messageId)
  const savedKey = ['assistantRatingSaved', messageId] as const
  const { data: rating } = useQuery<AssistantRating | null>({
    queryKey: key,
    queryFn: () => null,
    enabled: false,
    staleTime: Infinity,
    gcTime: Infinity,
  })
  // What the server last confirmed, apart from the optimistic choice shown,
  // for a failure to fall back to. Observed so it is never collected.
  useQuery<AssistantRating | null>({
    queryKey: savedKey,
    queryFn: () => null,
    enabled: false,
    staleTime: Infinity,
    gcTime: Infinity,
  })
  const [panel, setPanel] = useState<'closed' | 'open' | 'sent'>('closed')
  const [reasons, setReasons] = useState<AssistantReason[]>([])
  const [comment, setComment] = useState('')

  // One scope per reply: its writes run one after another, in the order they
  // were made, so the last choice is the one that stays — a slow first vote
  // can never land after the second.
  const write = useMutation({
    scope: { id: `assistantRating:${messageId}` },
    mutationKey: key,
    meta: { errorToast: false },
    mutationFn: (w: RatingWrite): Promise<AssistantRating | null> =>
      w.value === null
        ? clearAssistantRating(messageId).then(() => null)
        : rateAssistantMessage(messageId, {
            value: w.value,
            reasons: w.reasons,
            comment: w.comment,
          }),
    onMutate: (w) => {
      const previous = queryClient.getQueryData<AssistantRating | null>(key)
      const next: AssistantRating | null =
        w.value === null
          ? null
          : { value: w.value, feedbackDisplayId: previous?.feedbackDisplayId }
      queryClient.setQueryData<AssistantRating | null>(key, next)
    },
    onSuccess: (saved) => {
      // The server's answers arrive in order: the last one is what is saved.
      queryClient.setQueryData(savedKey, saved)
      // It is shown only when no later write is still queued behind it.
      if (queryClient.isMutating({ mutationKey: key }) <= 1) {
        queryClient.setQueryData(key, saved)
      }
    },
    onError: () => {
      // A failure puts back what the server last confirmed — never an
      // optimistic choice that was not saved.
      if (queryClient.isMutating({ mutationKey: key }) <= 1) {
        queryClient.setQueryData(
          key,
          queryClient.getQueryData<AssistantRating | null>(savedKey) ?? null,
        )
      }
    },
  })

  const vote = (value: 'up' | 'down') => {
    if (rating?.value === value) {
      setPanel('closed')
      write.mutate({ value: null })
      return
    }
    setPanel(value === 'down' ? 'open' : 'closed')
    write.mutate({ value })
  }

  const sendReasons = () =>
    write.mutate(
      { value: 'down', reasons, comment: comment.trim() },
      { onSuccess: () => setPanel('sent') },
    )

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
        onClick={() => vote(value)}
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

  const canSend =
    (reasons.length > 0 || comment.trim().length > 0) && !write.isPending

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
        {write.isError && (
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
              disabled={!canSend}
              onClick={sendReasons}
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
