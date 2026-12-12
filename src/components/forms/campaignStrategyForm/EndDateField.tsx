import { useFormContext } from 'react-hook-form'
import { useTranslation } from 'react-i18next'

import { Checkbox } from '@/components/ui/checkbox'
import { DatePicker } from '@/components/ui/date-picker'
import {
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { cn } from '@/lib'
import { canRunOpenEnded } from '@/lib/campaignEnd'
import { counted } from '@/lib/intl'
import { campaignDay, horizonWindow } from '@/lib/postGoal'
import type { CampaignType } from '@/types/campaigns'
import type { StrategyFormValues } from './schema'

/**
 * The campaign's end date, which a type with one phase — Evergreen — may
 * leave out, so the campaign runs on (CON-514). Each plan then reaches a few
 * periods ahead, which the line under it says. A type with more phases needs
 * the end to lay them out, so the box is off and the line says why.
 *
 * The date is the only state: the box is ticked exactly when there is none,
 * so what is saved is always what is shown. Ticking it clears the date;
 * unticking it puts in the end of the window a plan covers now — from today
 * when there is no start date yet — a date to change rather than an empty
 * picker the box would tick itself back over.
 */
export function EndDateField({
  type,
}: {
  /** The type the form holds, which may not be saved yet. */
  type: CampaignType | null | undefined
}) {
  const { t } = useTranslation()
  const form = useFormContext<StrategyFormValues>()
  const canRunOn = canRunOpenEnded(type)
  const cadence = form.watch('goal_cadence')
  const start = form.watch('start_date')
  const timeZone = form.watch('timezone')
  /** The end of the window a plan covers now, in the campaign's days. */
  const planEnd = () => {
    const today = campaignDay(new Date(), timeZone)
    return horizonWindow(cadence, start ?? today, today)?.to ?? today
  }

  return (
    <FormField
      control={form.control}
      name="end_date"
      render={({ field }) => {
        const runsOn = canRunOn && !field.value
        return (
          <FormItem>
            <FormLabel>{t('campaigns.strategy.endDate')}</FormLabel>
            <DatePicker
              value={field.value}
              onChange={field.onChange}
              placeholder={
                runsOn ? t('campaigns.strategy.noEndDate') : undefined
              }
            />
            <label
              className={cn(
                'flex items-center gap-2 text-sm',
                !canRunOn && 'text-tertiary-foreground',
              )}
            >
              <Checkbox
                checked={runsOn}
                disabled={!canRunOn}
                onCheckedChange={(checked) =>
                  field.onChange(checked === true ? null : planEnd())
                }
              />
              {t('campaigns.strategy.runsOn')}
            </label>
            {canRunOn ? (
              runsOn && (
                <p className="pl-5 text-xs text-tertiary-foreground">
                  {t(
                    cadence === 'week'
                      ? 'campaigns.strategy.horizonWeek'
                      : 'campaigns.strategy.horizonMonth',
                  )}
                </p>
              )
            ) : (
              <p className="pl-5 text-xs text-tertiary-foreground">
                {t(
                  'campaigns.strategy.endDateNeeded',
                  counted(type?.phases?.length ?? 0),
                )}
              </p>
            )}
            <FormMessage />
          </FormItem>
        )
      }}
    />
  )
}
