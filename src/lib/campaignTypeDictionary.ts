// Local mapping of campaign-type slugs to user-facing display info, the
// sibling of platformDictionary. The API is queried for ids, slugs, and the
// phase plan; the label and the sentence under it come from the catalogue
// (`campaigns.types`) and the icon lives here, so we fully control the wording
// the user sees.
//
// The backend's own `label`/`description` columns are deliberately not read.
// They are seeded copy that drifts from the product's voice — evergreen's ran
// to a paragraph while the rest stopped at a clause — and a database row is a
// poor place to review UI text.

import type { TFunction } from 'i18next'
import type { Icon } from '@phosphor-icons/react'
import {
  BookmarkSimpleIcon,
  ChatCircleIcon,
  EyeIcon,
  GaugeIcon,
  InfinityIcon,
  TargetIcon,
} from '@phosphor-icons/react'

export type CampaignTypeInfo = {
  label: string
  // One clause, comparable in length across every type — these are read as a
  // set, stacked, and one long entry makes the others look like afterthoughts.
  description: string
  icon: Icon
}

const CAMPAIGN_TYPE_ICONS = {
  evergreen: InfinityIcon,
  awareness: EyeIcon,
  engagement: ChatCircleIcon,
  conversion: TargetIcon,
  retention: BookmarkSimpleIcon,
} as const satisfies Record<string, Icon>

function isKnownType(slug: string): slug is keyof typeof CAMPAIGN_TYPE_ICONS {
  return Object.keys(CAMPAIGN_TYPE_ICONS).includes(slug)
}

/**
 * Display info for a campaign type, by its backend slug.
 *
 * A type we have no entry for still renders — its slug, capitalized, with no
 * sentence — so a new server-side type is a missing description rather than a
 * blank card. Add it here, and to `campaigns.types`, when one appears.
 */
export function campaignTypeInfo(t: TFunction, name: string): CampaignTypeInfo {
  const slug = name.toLowerCase()
  if (!isKnownType(slug)) {
    return {
      label: name.charAt(0).toUpperCase() + name.slice(1),
      description: '',
      icon: GaugeIcon,
    }
  }
  return {
    label: t(`campaigns.types.${slug}.label`),
    description: t(`campaigns.types.${slug}.description`),
    icon: CAMPAIGN_TYPE_ICONS[slug],
  }
}
