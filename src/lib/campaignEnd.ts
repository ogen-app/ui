import type { Campaign, CampaignType } from '@/types/campaigns'

/**
 * A campaign may run with a start date and no end date (CON-514), mirroring
 * the Go `campaignphase` package. Any campaign can be saved that way; only one
 * whose type has a single phase — Evergreen — can be planned that way, because
 * a type's phases are laid out between the two dates and an endless range has
 * nothing to split. The server refuses to plan the others
 * (`end_date_required`), so the screens ask for an end date instead.
 */

/** Starts on a day and runs on with no end date: `campaignphase.OpenEnded`. */
export function isOpenEnded(
  campaign: Pick<Campaign, 'start_date' | 'end_date'>,
): boolean {
  return Boolean(campaign.start_date) && !campaign.end_date
}

/**
 * Whether a campaign of this type can run with no end date: one phase, or a
 * type not read yet, as the server reads an unhydrated type.
 */
export function canRunOpenEnded(
  type: CampaignType | null | undefined,
): boolean {
  return (type?.phases?.length ?? 0) <= 1
}

/**
 * Open-ended, but its type has more than one phase, so it can't be planned
 * until it has an end date: `campaignphase.NeedsEndDate`.
 */
export function needsEndDate(
  campaign: Pick<Campaign, 'start_date' | 'end_date' | 'campaign_type'>,
): boolean {
  return isOpenEnded(campaign) && !canRunOpenEnded(campaign.campaign_type)
}
