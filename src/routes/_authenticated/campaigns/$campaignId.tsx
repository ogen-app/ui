import { createFileRoute, Outlet, useRouterState } from '@tanstack/react-router'
import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { PageContainer } from '@/components/page-primitives/PageContainer.tsx'
import { PageLoader } from '@/components/page-primitives/PageLoader.tsx'
import { PageError } from '@/components/page-primitives/PageError.tsx'
import { PageHeader } from '@/components/page-primitives/PageHeader.tsx'
import { CalendarDrawer } from '@/components/campaigns/calendar/CalendarDrawer'
import { PiecePeek } from '@/components/campaigns/calendar/PiecePeek'
import {
  SettingsSaveBar,
  SettingsSaveProvider,
} from '@/components/settings/settingsSave.tsx'
import { PAGE_ACTION_BAR_INSET } from '@/components/page-primitives/PageActionBar.tsx'
import { cn } from '@/lib'
import { useCampaign } from '@/hooks/useCampaigns.ts'
import { threadIdFor, useAssistantStore } from '@/stores/assistantStore.ts'
import { awaiting } from '@/lib/fetched'
import { campaignSection, type CampaignSectionId } from '@/lib/campaignSections'

export const Route = createFileRoute('/_authenticated/campaigns/$campaignId')({
  component: CampaignLayout,
})

// Section slug (from the URL) → the section it is. The shell depends on it,
// and the header names it — the campaign itself is the header's scope.
const SECTIONS = [
  // `/list` is the Posts row's route — the table is where posts are worked on,
  // and the calendar is the row beside it. The title says Posts because the
  // rail does; nothing outside the URL calls this a list.
  { slug: '/list', label: 'Posts', id: 'posts' },
  { slug: '/strategy', label: 'Strategy', id: 'strategy' },
  { slug: '/ideas', label: 'Ideas', id: 'ideas' },
  { slug: '/assets', label: 'Assets', id: 'assets' },
  { slug: '/activity', label: 'Activity', id: 'activity' },
  { slug: '/settings', label: 'Settings', id: 'settings' },
  { slug: '/overview', label: 'Overview', id: 'overview' },
  { slug: '/analytics', label: 'Analytics', id: 'analytics' },
] as const satisfies readonly {
  slug: string
  label: string
  id: CampaignSectionId
}[]

/**
 * Sections that read as a document: one scroll container, fading header.
 *
 * The fallback below is the calendar's shell, which is right for a grid and
 * wrong for everything else — so a new section that is neither a document nor
 * a form has to be named here, or it inherits a calendar's header actions.
 */
const DOCUMENT_SECTIONS: readonly string[] = ['Overview', 'Activity']

/**
 * The save context wraps every shell, not only the Strategy and Settings one
 * that draws its bar. The shell is chosen from the address, and the address
 * changes a render before the router lets go of the outgoing section — so on
 * the way out of Strategy the form rendered once inside another shell, found
 * no provider and threw into the error boundary.
 */
function CampaignLayout() {
  return (
    <SettingsSaveProvider>
      <CampaignShell />
    </SettingsSaveProvider>
  )
}

function CampaignShell() {
  const { t } = useTranslation()
  const { campaignId } = Route.useParams()
  const query = useCampaign(campaignId)
  const { data: campaign, isError } = query

  const pathname = useRouterState({ select: (s) => s.location.pathname })
  const found = SECTIONS.find((s) => pathname.includes(s.slug))
  const section = found?.label ?? 'Calendar'
  const title = t(campaignSection(found?.id ?? 'calendar').labelKey)

  // Being in a campaign is what makes its assistant thread available (CON-112);
  // post pages escape this layout, so they get their own thread instead. The
  // thread outlives this page — a content plan keeps generating after you
  // navigate away, and the thread list is how you get back to it.
  const openThread = useAssistantStore((s) => s.openThread)
  const renameThread = useAssistantStore((s) => s.renameThread)
  const threadId = threadIdFor({ kind: 'campaign', campaignId })
  const campaignName = campaign?.name

  useEffect(() => {
    openThread({ kind: 'campaign', campaignId }, '', '')
    // Only on arrival — the name is tracked separately so that renaming the
    // campaign doesn't yank the panel away from a thread the user is reading.
  }, [openThread, campaignId])

  useEffect(() => {
    // A campaign thread's own title and its campaign name are the same string.
    if (campaignName !== undefined)
      renameThread(threadId, campaignName.trim(), campaignName.trim())
  }, [renameThread, threadId, campaignName])

  // `awaiting`, not `isLoading` — see `lib/fetched`: without it a paused
  // read falls through to "Campaign not found".
  if (awaiting(query)) {
    return (
      <PageContainer>
        <PageLoader />
      </PageContainer>
    )
  }

  if (isError || !campaign) {
    return (
      <PageContainer>
        <PageError header={t('campaigns.notFound')} />
      </PageContainer>
    )
  }

  // Each shell fades its section in (`page-content-motion`), keyed by the
  // section so the fade replays on the way from one to the next rather than
  // once per campaign. Sections are a swap of the whole column — several
  // different documents behind one header — and switching between them without it is a
  // hard cut. Keyed by section rather than by route, so paging through the
  // calendar's weeks stays instant: the anchor changes, the section doesn't.
  //
  // Strategy and Settings edit inline and commit through the bottom save bar,
  // so they get the settings-page shell: one scroll container owning the
  // header, which scrolls away into the bar above, inside a positioned
  // wrapper the bar can anchor to without scrolling away with the cards.
  if (section === 'Strategy' || section === 'Settings') {
    return (
      <PageContainer variant={'fullFlex'}>
        <div className={'relative h-0 grow flex flex-col'}>
          <div className={'h-0 grow overflow-y-auto flex flex-col'}>
            <PageHeader title={title} scrollAway />
            {/* pt-4 is the shared 16px breath between a page header and its
                  first card — see the same value on Overview and Workspace
                  Settings. Both sections are two columns, and `PageColumns`
                  brings its own gutters, as on Strategy for all campaigns. */}
            <div
              key={section}
              className={cn('page-content-motion', PAGE_ACTION_BAR_INSET)}
            >
              <Outlet />
            </div>
          </div>
          <SettingsSaveBar />
        </div>
      </PageContainer>
    )
  }

  // Assets owns its whole page: its header carries an action that only means
  // something there (add *to this campaign*) and the page is one big drop
  // target, neither of which a shared header sitting outside it could do.
  // Ideas too, for its scroll frame: its header is sticky inside the one
  // scroller its list's bands pin under (CON-392). Posts for both reasons
  // Assets gives: ADD POST in its header, and a warnings drawer that squeezes
  // the header along with the table (`PostsListFrame`). Analytics, because its
  // header carries the dashboard's period and platforms.
  if (
    section === 'Assets' ||
    section === 'Ideas' ||
    section === 'Posts' ||
    section === 'Analytics'
  ) {
    return (
      <PageContainer variant={'fullFlex'}>
        <Outlet />
      </PageContainer>
    )
  }

  // Overview and Activity read as documents too — same scrolling shell and
  // header, minus the save button: nothing on them is edited in place.
  if (DOCUMENT_SECTIONS.includes(section)) {
    return (
      <PageContainer variant={'fullFlex'}>
        <div className={'h-0 grow overflow-y-auto flex flex-col'}>
          <PageHeader title={title} scrollAway />
          <div
            key={section}
            className={'page-content-motion px-3 lg:px-6 pt-4'}
          >
            <Outlet />
          </div>
        </div>
      </PageContainer>
    )
  }

  // The calendar's drawer sits beside the whole column, header included, so
  // it runs from the bar over the page to the bottom and the header's icons
  // stay with the grid they are about. The calendar draws its own header —
  // its range and controls are the route's (`CalendarHeader`) — and its own
  // gutters, since a header's hairline runs the column's full width.
  const calendar = section === 'Calendar'
  return (
    <PageContainer
      variant={'fullFlex'}
      className={cn('flex-row', calendar && 'relative')}
    >
      <div className={'flex-1 min-w-0 min-h-0 flex flex-col'}>
        {!calendar && <PageHeader title={title} />}
        <div
          key={section}
          className={cn(
            'page-content-motion grid overflow-hidden h-full',
            !calendar && 'px-3 lg:px-6',
          )}
        >
          <Outlet />
        </div>
      </div>
      {calendar && <CalendarDrawer campaignId={campaignId} />}
      {/* Over the column and the drawer, without moving either (CON-637). */}
      {calendar && <PiecePeek />}
    </PageContainer>
  )
}
