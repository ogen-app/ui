import { useId } from 'react'
import { useTranslation } from 'react-i18next'
import { ChipButton } from '@/components/ui/chip'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import type { FeedbackImpact } from '@/services/api/feedback'
import type { FeedbackDraft } from '@/stores/feedbackStore'
import { FaceRating } from './FaceRating'

const IMPACTS: readonly FeedbackImpact[] = [
  'nice_to_have',
  'saves_time',
  'blocking',
]

/** The server's cap on a message, in characters. */
export const MAX_MESSAGE_CHARS = 5000
const MAX_EXPECTED_CHARS = 1000

type Fields = Pick<
  FeedbackDraft,
  'type' | 'message' | 'expected' | 'impact' | 'rating' | 'quoteOk'
>

/**
 * Each type's own fields (board 1, frames A–D): the message, plus what only
 * that type asks — a bug's expectation, an idea's impact, praise's faces and
 * the permission to quote it.
 */
export function FeedbackTypeFields({
  fields,
  onChange,
  messageError,
}: {
  fields: Fields
  onChange: (next: Partial<Fields>) => void
  /** Said under the message, from the client's check or the server's. */
  messageError?: string
}) {
  const { t } = useTranslation()
  const id = useId()
  const messageLabel = t(`feedback.sheet.${fields.type}.message`)
  const tooLong = fields.message.length > MAX_MESSAGE_CHARS
  const error =
    messageError ??
    (tooLong
      ? t('feedback.sheet.tooLong', { max: MAX_MESSAGE_CHARS })
      : undefined)

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`${id}-message`}>{messageLabel}</Label>
        <Textarea
          id={`${id}-message`}
          value={fields.message}
          onChange={(e) => onChange({ message: e.target.value })}
          className="min-h-28"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-message-error` : undefined}
          // The sheet opens to type into.
          autoFocus
        />
        {error && (
          <p id={`${id}-message-error`} className="text-xs text-negative">
            {error}
          </p>
        )}
      </div>

      {fields.type === 'bug' && (
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`${id}-expected`}>
            {t('feedback.sheet.bug.expected')}
          </Label>
          <Input
            id={`${id}-expected`}
            value={fields.expected}
            maxLength={MAX_EXPECTED_CHARS}
            onChange={(e) => onChange({ expected: e.target.value })}
          />
        </div>
      )}

      {fields.type === 'idea' && (
        <div className="flex flex-col gap-1.5">
          <span id={`${id}-impact`} className="text-sm font-medium">
            {t('feedback.sheet.idea.impact')}
          </span>
          <div
            role="group"
            aria-labelledby={`${id}-impact`}
            className="flex flex-wrap gap-2"
          >
            {IMPACTS.map((impact) => {
              const on = fields.impact === impact
              return (
                <ChipButton
                  key={impact}
                  pressed={on}
                  aria-pressed={on}
                  onClick={() => onChange({ impact: on ? null : impact })}
                >
                  {t(`feedback.sheet.impact.${impact}`)}
                </ChipButton>
              )
            })}
          </div>
        </div>
      )}

      {fields.type === 'praise' && (
        <>
          <div className="flex flex-col gap-1.5">
            <span className="text-sm font-medium">
              {t('feedback.sheet.praise.rating')}
            </span>
            <FaceRating
              value={fields.rating}
              onChange={(rating) => onChange({ rating })}
              label={t('feedback.sheet.praise.rating')}
              clearable
            />
          </div>
          <div className="flex items-center gap-2">
            <Checkbox
              id={`${id}-quote`}
              checked={fields.quoteOk}
              onCheckedChange={(checked) =>
                onChange({ quoteOk: checked === true })
              }
            />
            <Label htmlFor={`${id}-quote`} className="font-normal">
              {t('feedback.sheet.praise.quoteOk')}
            </Label>
          </div>
        </>
      )}
    </div>
  )
}
