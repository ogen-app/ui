import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { cn } from '@/lib'
import { useEntitlement } from '@/hooks/useEntitlements'
import { campaignTypeInfo } from '@/lib/campaignTypeDictionary'
import type { CampaignType } from '@/types/campaigns'

/**
 * The campaign-type chooser, shared by the create dialog and campaign
 * settings so a campaign's type is picked the same way whenever it is picked.
 *
 * Every word on these cards comes from `campaignTypeDictionary` — the API
 * supplies which types exist, not what they are called.
 */

/** The type a campaign gets unless the user picks otherwise. */
export const DEFAULT_CAMPAIGN_TYPE = 'evergreen'

/**
 * Whether a type is that default.
 *
 * By name rather than by id, like `orderCampaignTypes` beside it: ids are the
 * workspace's rows and differ per tenant, the name is the vocabulary.
 */
function isDefaultType(type: CampaignType): boolean {
  return type.name.toLowerCase() === DEFAULT_CAMPAIGN_TYPE
}

/**
 * Evergreen first, then the API's own order. It is the default, and a default
 * that isn't the first thing you see isn't really presented as one — the API
 * sorts alphabetically, which buries it fourth.
 */
export function orderCampaignTypes(types: CampaignType[]): CampaignType[] {
  return [...types].sort((a, b) => {
    const ae = a.name.toLowerCase() === DEFAULT_CAMPAIGN_TYPE ? 0 : 1
    const be = b.name.toLowerCase() === DEFAULT_CAMPAIGN_TYPE ? 0 : 1
    return ae - be
  })
}

/** The id to preselect: evergreen when the API offers it, else the first type. */
export function defaultCampaignTypeId(types: CampaignType[]): string | null {
  const ordered = orderCampaignTypes(types)
  return ordered[0]?.id ?? null
}

/**
 * One row of the chooser, and — with `asButton` off — the same card standing
 * in for a type that has already been decided.
 */
function TypeCardBody({ type }: { type: CampaignType }) {
  const { t } = useTranslation()
  const { label, description, icon: Icon } = campaignTypeInfo(t, type.name)
  return (
    <>
      <span
        className={cn(
          'flex size-10 shrink-0 items-center justify-center rounded-md transition-colors',
          'bg-secondary group-data-[selected=true]:bg-foreground group-data-[selected=true]:text-background',
        )}
      >
        <Icon className="size-6" />
      </span>
      <span className="flex min-w-0 flex-col gap-0.5 text-left">
        <span className="text-base font-medium">{label}</span>
        {description && (
          <span className="text-sm text-secondary-foreground">
            {description}
          </span>
        )}
      </span>
    </>
  )
}

/**
 * The chooser: one card per type, stacked.
 *
 * Vertical rather than the row of five tiles it replaced, because each card
 * now carries the type's own explanation — five columns had nowhere to put a
 * sentence, which is how the description ended up in a `title` tooltip that
 * only a mouse could find (and only by hovering something with no sign it was
 * hoverable).
 *
 * **A tier that allows evergreen only makes this a shorter list, not a list of
 * locks** (CON-232). The whole disposition for `all_campaign_types` is *hide*:
 * somebody is mid-decision here, and a row they cannot pick is noise laid
 * across the four they can — the card carries a name, an icon and a sentence,
 * all of which would still be there arguing for a choice that is not on offer.
 * The place to sell a campaign type is the plan screen, which is where its
 * description belongs and where it already is.
 *
 * The one type that survives the filter regardless is the one already chosen. A
 * campaign that holds a type its tier no longer includes keeps it — the tier
 * decides what may be *picked*, never what exists — and a picker that dropped
 * the current value would show a campaign with no type selected and offer to
 * silently change it on the next save.
 */
export function CampaignTypePicker({
  types,
  value,
  onChange,
  disabled = false,
  className,
}: {
  types: CampaignType[]
  value: string
  onChange: (id: string) => void
  disabled?: boolean
  className?: string
}) {
  const { t } = useTranslation()
  const everyType = useEntitlement('all_campaign_types')
  const evergreenOnly = everyType.state === 'denied'
  const offered = orderCampaignTypes(types).filter(
    (type) => !evergreenOnly || isDefaultType(type) || type.id === value,
  )

  return (
    <div
      className={cn('grid grid-cols-1 gap-3', className)}
      role="radiogroup"
      aria-label={t('campaigns.type.label')}
    >
      {offered.map((type) => {
        const selected = value === type.id
        return (
          <button
            key={type.id}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(type.id)}
            disabled={disabled}
            data-selected={selected}
            className={cn(
              'group flex items-center gap-3 rounded-md border px-4 py-4 cursor-pointer transition-colors',
              'disabled:pointer-events-none disabled:opacity-50',
              selected
                ? 'border-foreground text-foreground'
                : 'border-quaternary text-primary-foreground hover:border-foreground',
            )}
          >
            <TypeCardBody type={type} />
          </button>
        )
      })}
    </div>
  )
}

/**
 * A campaign's type once it has one: the same card the chooser draws, minus
 * the choosing.
 *
 * It is a statement rather than a control because the type is not an ordinary
 * setting — it picks the phase plan every post is generated against, so
 * switching it half-way through a campaign is a decision the product intends
 * to restrict. `action` is where that lives: a Change button today, whatever
 * the restriction turns out to be later.
 */
export function CampaignTypeCard({
  type,
  action,
  className,
}: {
  type: CampaignType | null | undefined
  action?: ReactNode
  className?: string
}) {
  const { t } = useTranslation()
  return (
    <div
      className={cn(
        'group flex items-center gap-3 rounded-md border border-quaternary px-4 py-4 min-w-0',
        className,
      )}
    >
      {type ? (
        <TypeCardBody type={type} />
      ) : (
        <span className="flex min-w-0 flex-col gap-0.5 text-left">
          <span className="text-base font-medium">
            {t('campaigns.type.none')}
          </span>
          <span className="text-sm text-secondary-foreground">
            {t('campaigns.type.noneHint')}
          </span>
        </span>
      )}
      {action && <div className="ml-auto shrink-0 pl-3">{action}</div>}
    </div>
  )
}
