import { useMemo } from 'react'
import { useFormContext } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import type { TFunction } from 'i18next'
import { HugeiconsIcon } from '@hugeicons/react'
import { Cancel01Icon, Tick02Icon } from '@hugeicons/core-free-icons'

import { Explainer } from '@/components/page-primitives/Explainer'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { TextSelect } from '@/components/ui/text-select'
import {
  WEEKDAY_TOKENS,
  isValidClock,
  type WeekdayToken,
} from '@/lib/campaignScheduling'
import { describeTimeZone, timeZoneNames } from '@/lib/timeZones'
import type { StrategyFormValues } from './schema'
import { ToggleTile } from '@/components/ui/toggle-tile'
import { counted, formatDate, formatList } from '@/lib/intl'

// The server's own token order is Monday-first, which is also how a publishing
// week reads even where the calendar starts on Sunday — so the picker walks the
// tokens as they come. Their names are `Intl`'s, in the app's language:
// 1 January 2024 was a Monday.
function dayName(
  token: WeekdayToken,
  weekday: 'short' | 'long',
  locale: string,
): string {
  const offset = WEEKDAY_TOKENS.indexOf(token)
  return (
    formatDate(
      new Date(Date.UTC(2024, 0, 1 + offset)),
      { weekday, timeZone: 'UTC' },
      locale,
    ) ?? token
  )
}

const SPREAD_PRESETS = [0, 15, 30, 60, 120]

/** "± 15 minutes", and whole hours as hours for the presets. */
function spreadName(t: TFunction, minutes: number): string {
  if (minutes === 0) return t('campaigns.strategy.scheduling.spreadNone')
  if (SPREAD_PRESETS.includes(minutes) && minutes % 60 === 0) {
    return t('campaigns.strategy.scheduling.spreadHours', counted(minutes / 60))
  }
  return t('campaigns.strategy.scheduling.spreadMinutes', counted(minutes))
}

/**
 * When the campaign publishes: the hour the scheduler aims at, how far it may
 * drift from it, and the days it skips (CON-181).
 *
 * These are campaign columns, edited on the same form as the rest of the page
 * and written by the header's Save. The content-plan flow reads them when it
 * places each generated draft.
 */
export function SchedulingCard() {
  const { t, i18n } = useTranslation()
  const form = useFormContext<StrategyFormValues>()
  const publishingTime = form.watch('publishing_time')
  const timezone = form.watch('timezone')
  const spreadMinutes = form.watch('spread_minutes')
  const publishingDays = form.watch('publishing_days')

  const enabledDays = useMemo(
    () => new Set(publishingDays.map((d) => d.trim().toLowerCase())),
    [publishingDays],
  )

  // A stored zone this browser's ICU data doesn't list still has to be
  // selectable, or opening the page would silently offer to replace it.
  const zoneOptions = useMemo(() => {
    const names = timeZoneNames()
    const all = names.includes(timezone) ? names : [timezone, ...names]
    return all.map((name) => ({
      id: name,
      displayValue: describeTimeZone(name),
    }))
  }, [timezone])

  // The spread the campaign actually has may not be one of the presets — a
  // value written before the list changed, or by the assistant. Show it rather
  // than silently snapping to a neighbour.
  const spreads = SPREAD_PRESETS.includes(spreadMinutes)
    ? SPREAD_PRESETS
    : [...SPREAD_PRESETS, spreadMinutes]
  const spreadOptions = spreads.map((minutes) => ({
    id: String(minutes),
    displayValue: spreadName(t, minutes),
  }))

  const toggleDay = (token: WeekdayToken) => {
    const next = new Set(enabledDays)
    if (next.has(token)) {
      // Switching the last day off would not stop publishing — the server reads
      // an empty set as every day (`scheduling.EnabledWeekdays`), so the card
      // would say "never" while the scheduler published daily.
      if (next.size <= 1) return
      next.delete(token)
    } else {
      next.add(token)
    }
    form.setValue(
      'publishing_days',
      WEEKDAY_TOKENS.filter((day) => next.has(day)),
      { shouldDirty: true },
    )
  }

  const skipped = WEEKDAY_TOKENS.filter((day) => !enabledDays.has(day))

  return (
    <Card title={t('campaigns.strategy.scheduling.title')} capped>
      <Explainer id="campaign-scheduling-preferences">
        {t('campaigns.strategy.scheduling.explainer')}
      </Explainer>

      {/* One gap for all three controls: time, zone and spread sit on the same
          line, and a tighter gap inside the pair than beside it made the row
          read as two rows that happen to be level. */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-x-4 gap-y-5">
        {/* Time and zone are one setting read in two parts — an hour without
            its zone means nothing — so they share a column and a single
            description under the pair rather than each carrying their own. */}
        <div className="flex min-w-0 flex-col gap-2">
          <Label htmlFor="publish-time">
            {t('campaigns.strategy.scheduling.time')}
          </Label>
          <div className="flex items-stretch gap-4 min-w-0">
            <Input
              id="publish-time"
              type="time"
              inputSize="lg"
              value={publishingTime}
              onChange={(e) => {
                // The time input clears to "" mid-edit, and the server rejects
                // anything that isn't a zero-padded HH:MM.
                if (!isValidClock(e.target.value)) return
                form.setValue('publishing_time', e.target.value, {
                  shouldDirty: true,
                })
              }}
              className="w-28 shrink-0"
            />
            {/* The zone name is the long one — "Europe/Amsterdam (GMT+2)" —
                so it takes what the time field leaves and truncates rather
                than pushing the row wider. */}
            <div className="min-w-0 flex-1">
              <TextSelect
                id="publish-timezone"
                variant="default"
                size="lg"
                value={timezone}
                onValueChange={(value) =>
                  form.setValue('timezone', value, { shouldDirty: true })
                }
                elements={zoneOptions}
              />
            </div>
          </div>
          <p className="text-xs text-tertiary-foreground">
            {t('campaigns.strategy.scheduling.timeHelp')}
          </p>
        </div>

        <div className="flex min-w-0 flex-col gap-2">
          <Label htmlFor="publish-spread">
            {t('campaigns.strategy.scheduling.spread')}
          </Label>
          <TextSelect
            id="publish-spread"
            variant="default"
            size="lg"
            value={String(spreadMinutes)}
            onValueChange={(v) =>
              form.setValue('spread_minutes', Number(v), { shouldDirty: true })
            }
            elements={spreadOptions}
          />
          <p className="text-xs text-tertiary-foreground">
            {t('campaigns.strategy.scheduling.spreadHelp')}
          </p>
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <Label asChild>
          <span>{t('campaigns.strategy.scheduling.days')}</span>
        </Label>
        {/* Seven equal columns across the full width, so the week reads as a
            week rather than as a row of chips that happens to be seven long. */}
        <div className="grid grid-cols-7 gap-2">
          {WEEKDAY_TOKENS.map((token) => {
            const on = enabledDays.has(token)
            return (
              <ToggleTile
                key={token}
                on={on}
                onToggle={() => toggleDay(token)}
                aria-label={dayName(token, 'long', i18n.language)}
                label={dayName(token, 'short', i18n.language)}
                className="flex-col gap-1"
              >
                {/* A tick on a day that publishes and a cross on one that is
                    skipped: the strike-through alone read as a day that was
                    merely greyed out, not as a choice somebody made. */}
                <HugeiconsIcon
                  icon={on ? Tick02Icon : Cancel01Icon}
                  size={16}
                  strokeWidth={1.5}
                  aria-hidden
                />
              </ToggleTile>
            )
          })}
        </div>
        {/* Outside the Explainer on purpose: this is the state of the campaign,
            not a lesson, so it has to survive the note being closed. */}
        <p className="text-xs text-tertiary-foreground">
          {skipped.length === 0
            ? t('campaigns.strategy.scheduling.everyDay')
            : t('campaigns.strategy.scheduling.skipping', {
                days: formatList(
                  skipped.map((d) => dayName(d, 'long', i18n.language)),
                ),
              })}
        </p>
      </div>
    </Card>
  )
}
