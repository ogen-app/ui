import { z } from 'zod'
import type { TFunction } from 'i18next'

import {
  DEFAULT_PUBLISHING_TIME,
  DEFAULT_SPREAD_MINUTES,
  MAX_SPREAD_MINUTES,
  defaultPublishingDays,
  displayTimeZone,
} from '@/lib/campaignScheduling'
import { normalizeGoalCadence } from '@/lib/postGoal'
import type { Campaign } from '@/types/campaigns'

const numericString = (t: TFunction) =>
  z
    .string()
    .refine(
      (v) => v === '' || Number.isFinite(Number(v)),
      t('campaigns.strategy.goals.notANumber'),
    )

/**
 * The Strategy page's form values — the campaign's commitments, in one form.
 *
 * Every column here is something the campaign promises: what it says, who it
 * says it to, over what window, at what rate, on which channels, for how much.
 * The columns that are *about the record* rather than the commitment — its
 * name, its tags, whether it is archived — are the Settings page's, and are
 * deliberately absent: two forms editing one field is how a page ends up
 * saving a stale copy of it.
 *
 * It lives here rather than in `CampaignStrategyForm` because the Messaging,
 * Goal and Scheduling cards read the same form through `useFormContext` — they
 * edit campaign columns like every other field on the page, and are applied
 * together by the header's Save.
 *
 * Built per language: its messages are the catalogue's.
 */
export const strategySchema = (t: TFunction) =>
  z.object({
    // What the campaign says. Rewritten wholesale by `enrichBrief` — see the
    // assistant handling in `CampaignStrategyForm`.
    description: z.string(),
    target_persona: z.string(),
    key_messages: z.string(),
    tone_guidelines: z.string(),
    campaign_type_id: z.string().min(1, t('campaigns.type.required')),
    start_date: z.string().nullable(),
    end_date: z.string().nullable(),
    /** Posts per `goal_cadence` period — see `lib/postGoal`, not a total. */
    estimated_post_count: numericString(t),
    goal_cadence: z.enum(['week', 'month']),
    publishing_time: z.string(),
    timezone: z.string(),
    publishing_days: z.array(z.string()),
    spread_minutes: z.number().int().min(0).max(MAX_SPREAD_MINUTES),
    language: z.string(),
    target_platforms: z.array(
      z.object({
        id: z.string(),
        post_types: z.array(z.string()),
        // Carried through untouched: the campaign's Pinterest defaults, edited
        // on its settings page (CON-591).
        options: z
          .object({
            default_boards: z.record(z.string(), z.string()).optional(),
            default_link: z.string().optional(),
          })
          .optional(),
      }),
    ),
  })

export type StrategyFormValues = z.infer<ReturnType<typeof strategySchema>>

/**
 * The campaign as the form holds it. The scheduling fields fall back to the
 * server's own defaults rather than to blanks: they are `NOT NULL` columns, so
 * an empty one means an old row the migration hasn't been read back through
 * yet, not "unset".
 */
export function strategyDefaultValues(campaign: Campaign): StrategyFormValues {
  return {
    description: campaign.description,
    target_persona: campaign.target_persona,
    key_messages: campaign.key_messages,
    tone_guidelines: campaign.tone_guidelines,
    campaign_type_id: campaign.campaign_type_id,
    start_date: campaign.start_date,
    end_date: campaign.end_date,
    estimated_post_count:
      campaign.estimated_post_count == null
        ? ''
        : String(campaign.estimated_post_count),
    goal_cadence: normalizeGoalCadence(campaign.goal_cadence),
    publishing_time: campaign.publishing_time || DEFAULT_PUBLISHING_TIME,
    // `""` is how the server spells UTC; the picker needs a zone to select.
    timezone: displayTimeZone(campaign.timezone),
    publishing_days: campaign.publishing_days?.length
      ? campaign.publishing_days
      : defaultPublishingDays(),
    spread_minutes: campaign.spread_minutes ?? DEFAULT_SPREAD_MINUTES,
    language: campaign.language,
    target_platforms: campaign.target_platforms ?? [],
  }
}
