import { useId } from 'react'
import { useFormContext } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { ChipButton } from '@/components/ui/chip'
import { Checkbox } from '@/components/ui/checkbox'
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import type { FeedbackImpact, FeedbackType } from '@/services/api/feedback'
import type { FeedbackDraft } from '@/stores/feedbackStore'
import { FaceRating } from './FaceRating'

const IMPACTS: readonly FeedbackImpact[] = [
  'nice_to_have',
  'saves_time',
  'blocking',
]

/** The server's caps, in characters. */
export const MAX_MESSAGE_CHARS = 5000
export const MAX_EXPECTED_CHARS = 1000

/** The sheet's form values: a draft without its files and switches. */
export type FeedbackFields = Pick<
  FeedbackDraft,
  'type' | 'message' | 'expected' | 'impact' | 'rating' | 'quoteOk'
>

/**
 * Each type's own fields (board 1, frames A–D): the message, plus what only
 * that type asks — a bug's expectation, an idea's impact, praise's faces and
 * the permission to quote it. Inside the sheet's `Form`.
 */
export function FeedbackTypeFields({
  type,
  serverMessageError,
}: {
  type: FeedbackType
  /** The server's refusal of the message, under it when the form has none. */
  serverMessageError?: string
}) {
  const { t } = useTranslation()
  const id = useId()
  const { control } = useFormContext<FeedbackFields>()

  return (
    <div className="flex flex-col gap-4">
      <FormField
        control={control}
        name="message"
        render={({ field }) => (
          <FormItem className="gap-1.5">
            <FormLabel>{t(`feedback.sheet.${type}.message`)}</FormLabel>
            <FormControl>
              <Textarea
                {...field}
                className="min-h-28"
                aria-required
                // The sheet opens to type into.
                autoFocus
              />
            </FormControl>
            <FormMessage>{serverMessageError}</FormMessage>
          </FormItem>
        )}
      />

      {type === 'bug' && (
        <FormField
          control={control}
          name="expected"
          render={({ field }) => (
            <FormItem className="gap-1.5">
              <FormLabel>{t('feedback.sheet.bug.expected')}</FormLabel>
              <FormControl>
                <Input {...field} maxLength={MAX_EXPECTED_CHARS} />
              </FormControl>
            </FormItem>
          )}
        />
      )}

      {type === 'idea' && (
        <FormField
          control={control}
          name="impact"
          render={({ field }) => (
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
                  const on = field.value === impact
                  return (
                    <ChipButton
                      key={impact}
                      pressed={on}
                      aria-pressed={on}
                      onClick={() => field.onChange(on ? null : impact)}
                    >
                      {t(`feedback.sheet.impact.${impact}`)}
                    </ChipButton>
                  )
                })}
              </div>
            </div>
          )}
        />
      )}

      {type === 'praise' && (
        <>
          <FormField
            control={control}
            name="rating"
            render={({ field }) => (
              <div className="flex flex-col gap-1.5">
                <span className="text-sm font-medium">
                  {t('feedback.sheet.praise.rating')}
                </span>
                <FaceRating
                  value={field.value}
                  onChange={field.onChange}
                  label={t('feedback.sheet.praise.rating')}
                  clearable
                />
              </div>
            )}
          />
          <FormField
            control={control}
            name="quoteOk"
            render={({ field }) => (
              <FormItem className="flex-row items-center gap-2">
                <FormControl>
                  <Checkbox
                    checked={field.value}
                    onCheckedChange={(checked) =>
                      field.onChange(checked === true)
                    }
                  />
                </FormControl>
                <FormLabel className="font-normal">
                  {t('feedback.sheet.praise.quoteOk')}
                </FormLabel>
              </FormItem>
            )}
          />
        </>
      )}
    </div>
  )
}
