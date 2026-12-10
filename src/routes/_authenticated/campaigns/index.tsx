import { useRef, useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button.tsx'
import { PageContainer } from '@/components/page-primitives/PageContainer.tsx'
import { PageLoader } from '@/components/page-primitives/PageLoader.tsx'
import { PageError } from '@/components/page-primitives/PageError.tsx'
import { PageHeader } from '@/components/page-primitives/PageHeader.tsx'
import { PageGridEmptyState } from '@/components/page-primitives/PageGridEmptyState.tsx'
import { PlusIcon } from '@phosphor-icons/react'
import { ArchivedCampaigns } from '@/components/campaigns/ArchivedCampaigns.tsx'
import { CampaignCard } from '@/components/campaigns/CampaignCard.tsx'
import { CreateCampaignDialog } from '@/components/campaigns/CreateCampaignDialog.tsx'
import { useCampaigns } from '@/hooks/useCampaigns.ts'
import { LIST_ROW, useListKeys } from '@/hooks/useListKeys'
import { CARD_CURSOR } from '@/components/page-primitives/listCards'
import { cn } from '@/lib'
import { awaiting } from '@/lib/fetched'
import { campaignGroups } from '@/lib/campaignOverview'
import { formatNumber } from '@/lib/intl'
import { UpgradeDialog } from '@/components/entitlements/UpgradeDialog.tsx'
import { useUpgradeGate } from '@/components/entitlements/useUpgradeGate.ts'

/**
 * There is one campaigns list, with the archive as a drawer at the foot of it
 * (CON-156). `?archived=true` opens that drawer on arrival rather than
 * selecting a second view: it is what archiving a campaign redirects to, so
 * the campaign that just left this list can be seen arriving in the pile below
 * it instead of appearing to have been deleted. Still in the address rather
 * than in state because it is a place you can send someone to.
 */
type CampaignsSearch = { archived?: boolean }

export const Route = createFileRoute('/_authenticated/campaigns/')({
  staticData: { help: 'campaigns' },
  component: Campaigns,
  validateSearch: (search: Record<string, unknown>): CampaignsSearch => ({
    ...(search.archived === true || search.archived === 'true'
      ? { archived: true }
      : {}),
  }),
})

function Campaigns() {
  const { t } = useTranslation()
  const { archived = false } = Route.useSearch()
  const query = useCampaigns()
  const { data: campaigns, isError } = query
  const [creating, setCreating] = useState(false)
  // Both the header action and the empty state's open the same dialog, so both
  // go through the same gate — an allowance that only stopped one of them would
  // be reachable by having no campaigns yet.
  const gate = useUpgradeGate('active_campaigns')
  const create = gate.intent(() => setCreating(true))

  const hasCampaigns = !!(campaigns && campaigns.length > 0)
  // j / k and Enter over the cards, across the groups (CON-582).
  const listRef = useRef<HTMLDivElement>(null)
  useListKeys(listRef)

  // `awaiting`, not `isLoading` — see `lib/fetched`. Below this line the
  // screen is entitled to say the workspace has no campaigns.
  if (awaiting(query)) {
    return (
      <PageContainer>
        <PageLoader />
      </PageContainer>
    )
  }

  if (isError) {
    return (
      <PageContainer>
        <PageError header={t('campaigns.error')} />
      </PageContainer>
    )
  }

  // One scroll container owning the sticky header, the same shell as Overview
  // and Settings. No large title: this is the list you steer from, so its
  // name and ADD CAMPAIGN stay in the header however far you scroll. It is the
  // Overview row with no campaign chosen, and is titled as the rail names it.
  return (
    <PageContainer variant="fullFlex" className="page-content-motion">
      <div className="h-0 grow overflow-y-auto flex flex-col">
        <PageHeader
          title={t('nav.campaign.overview')}
          actions={
            <Button onClick={create} size="lg">
              <PlusIcon className="size-4" />
              <span>{t('campaigns.add')}</span>
            </Button>
          }
        />
        {hasCampaigns ? (
          // Grouped by stage, as the Overview names them: what is out, what
          // is coming, what isn't set up, what is over.
          <div ref={listRef} className="flex flex-col gap-6 px-3 lg:px-6 pt-4">
            {campaignGroups(campaigns!, new Date()).map((group) => (
              <section key={group.id} className="flex flex-col gap-3">
                <h2 className="font-display text-base font-medium">
                  {t(`campaigns.list.group.${group.id}`)}
                  <span className="ml-2 font-sans text-sm font-normal text-tertiary-foreground tabular-nums">
                    {formatNumber(group.campaigns.length)}
                  </span>
                </h2>
                <ul className="flex flex-col gap-3">
                  {group.campaigns.map((campaign) => (
                    <li
                      key={campaign.id}
                      {...LIST_ROW}
                      className={cn(CARD_CURSOR, 'rounded-md')}
                    >
                      <CampaignCard campaign={campaign} />
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        ) : (
          <div className="grow grid px-3 lg:px-6 pb-6">
            <PageGridEmptyState
              title={t('campaigns.empty.title')}
              subtitle={t('campaigns.empty.subtitle')}
              actions={
                <Button onClick={create} variant="defaultInverted">
                  <PlusIcon className="size-4" />
                  <span>{t('campaigns.add')}</span>
                </Button>
              }
            />
          </div>
        )}
        {/* After both branches: a workspace whose only campaigns are archived
            still has to be able to reach them, and the empty state's `grow`
            leaves this sitting at the bottom of the screen where it belongs.
            It spans the page like the cards above it, so the drawer lines up
            with the list it continues. */}
        <div className="px-3 lg:px-6 pt-2 pb-10">
          <ArchivedCampaigns defaultOpen={archived} />
        </div>
      </div>
      <CreateCampaignDialog
        open={creating}
        onClose={() => setCreating(false)}
      />
      <UpgradeDialog gate={gate} />
    </PageContainer>
  )
}
