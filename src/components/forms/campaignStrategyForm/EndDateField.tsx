import { useState } from 'react'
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
import type { CampaignType } from '@/types/campaigns'
import type { StrategyFormValues } from './schema'

/**
 * The campaign's end date, which a type with one phase — Evergreen — may
 * leave out, so the campaign runs on (CON-514). "Runs on with no end date"
 * clears the date and holds the picker shut; each plan then reaches a few
 * periods ahead, which the line under it says. A type with more phases needs
 * the end to lay them out, so the box is off and the line says why.
 *
 * The choice is the field's own state rather than a form value: what is saved
 * is only ever the date or its absence.
 */
export function EndDateField({
  type,
  runsOnAtFirst,
}: {
  /** The type the form holds, which may not be saved yet. */
  type: CampaignType | null | undefined
  /** The saved campaign has a start date and no end date. */
  runsOnAtFirst: boolean
}) {
  const { t } = useTranslation()
  const form = useFormContext<StrategyFormValues>()
  const [chosen, setChosen] = useState(runsOnAtFirst)
  const canRunOn = canRunOpenEnded(type)
  const runsOn = canRunOn && chosen
  const cadence = form.watch('goal_cadence')

  return (
    <FormField
      control={form.control}
      name="end_date"
      render={({ field }) => (
        <FormItem>
          <FormLabel>{t('campaigns.strategy.endDate')}</FormLabel>
          <DatePicker
            value={runsOn ? null : field.value}
            onChange={field.onChange}
            disabled={runsOn}
            placeholder={runsOn ? t('campaigns.strategy.noEndDate') : undefined}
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
              onCheckedChange={(checked) => {
                const on = checked === true
                setChosen(on)
                if (on) field.onChange(null)
              }}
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
              {t('campaigns.strategy.endDateNeeded', {
                count: type?.phases?.length ?? 0,
              })}
            </p>
          )}
          <FormMessage />
        </FormItem>
      )}
    />
  )
}
