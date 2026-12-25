import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { z } from 'zod'
import { useTranslation } from 'react-i18next'
import { PageContainer } from '@/components/page-primitives/PageContainer'
import { PageHeader } from '@/components/page-primitives/PageHeader'
import { PageLoader } from '@/components/page-primitives/PageLoader'
import { PageError } from '@/components/page-primitives/PageError'
import { usePlatformViews, usePlatforms } from '@/hooks/usePlatforms'
import { focusedAccount } from '@/lib/platformFocus'
import {
  SettingsSaveBar,
  SettingsSaveProvider,
} from '@/components/settings/settingsSave'
import { PageColumns } from '@/components/page-primitives/PageColumns'
import { WorkspaceSection } from '@/components/workspace-settings/WorkspaceSection'
import { PlanSection } from '@/components/workspace-settings/PlanSection'
import { PeopleSection } from '@/components/workspace-settings/PeopleSection'
import { PlatformsSection } from '@/components/workspace-settings/PlatformsSection'
import { ConnectPlatformsSection } from '@/components/workspace-settings/ConnectPlatformsSection'
import { ConnectInvitesSection } from '@/components/workspace-settings/ConnectInvitesSection'
import { ConnectLanding } from '@/components/workspace-settings/ConnectLanding'
import { IntegrationsSection } from '@/components/workspace-settings/IntegrationsSection'
import { DeleteWorkspaceCard } from '@/components/workspace-settings/DeleteWorkspaceCard'
import { awaiting } from '@/lib/fetched'

/**
 * Where the connect flow comes back to (CON-217), and where the expiry emails
 * point (CON-219).
 *
 * Every one of these is written by the backend, not by a link in the app: the
 * browser leaves for the platform's consent screen and is redirected here with
 * the outcome. All three are optional and none is trusted for anything beyond
 * choosing a message — `connected` and `reconnect` name things the server has
 * already done or decided.
 */
const workspaceSettingsSearchSchema = z.object({
  /** Zernio platform id of an account that just finished connecting. */
  connected: z.string().optional(),
  /** A `connect_error` code; see `ConnectLanding` for the ones we word. */
  connect_error: z.string().optional(),
  /**
   * An account to reconnect: from a "your connection is expiring" email
   * (CON-219), or the assistant's `open_connect` (CON-464). Its row is singled
   * out and its Reconnect button takes the focus; the user presses it.
   */
  reconnect: z.string().optional(),
  /** The reconnect's platform slug, for when the account isn't found. */
  platform: z.string().optional(),
  /** A platform slug to connect a new account on (CON-464): its tile. */
  connect: z.string().optional(),
  /**
   * An account to ask its owner to reconnect (CON-616): the expiry email's
   * second button. Opens the link's form for it, then lets go of the param.
   */
  ask_owner: z.string().optional(),
  /**
   * A connect link to open the details of (CON-616) — where a link's
   * notification points. Let go of once the details close.
   */
  link: z.string().optional(),
  /**
   * An account to point at without asking anything (CON-616): Sent links'
   * View account. Unlike `reconnect`, a broken one is not offered a reconnect.
   */
  account: z.string().optional(),
})

export const Route = createFileRoute('/_authenticated/workspace-settings/')({
  staticData: { help: 'workspace-settings' },
  validateSearch: workspaceSettingsSearchSchema,
  component: WorkspaceSettings,
})

/** Workspace Settings page: workspace identity, connected platforms, connect grid. */
function WorkspaceSettings() {
  const { t } = useTranslation()
  const {
    connected,
    connect_error: connectError,
    reconnect,
    platform,
    connect,
    ask_owner: askOwner,
    link,
    account,
  } = Route.useSearch()
  const navigate = useNavigate({ from: Route.fullPath })
  // The two params that open a dialog are read once: left in the address they
  // would open it again on every reload.
  const letGo = (key: 'ask_owner' | 'link') =>
    void navigate({
      search: (prev) => ({ ...prev, [key]: undefined }),
      replace: true,
    })
  const platforms = usePlatforms()
  const { isError } = platforms
  const views = usePlatformViews()
  const reconnecting = account
    ? { accountId: account, quiet: true }
    : reconnect || platform
      ? { accountId: reconnect, platform }
      : undefined
  // A reconnect whose account — or whole platform — isn't connected here
  // lands on that platform's tile instead of on nothing (CON-480).
  const unfound =
    reconnecting &&
    !focusedAccount(
      views.filter((v) => v.connectedPublishers.length > 0),
      reconnecting,
    )
      ? platform
      : undefined

  // `awaiting`, not `isLoading` — see `lib/fetched`.
  if (awaiting(platforms)) {
    return (
      <PageContainer>
        <PageLoader />
      </PageContainer>
    )
  }

  if (isError) {
    return (
      <PageContainer>
        {/* The connect callback still has to be consumed here — this page is
            where the flow returns, and the failed platforms request above has
            nothing to do with the outcome in the URL. Without it the
            parameters survive to re-announce themselves on every reload. */}
        <ConnectLanding connected={connected} connectError={connectError} />
        <PageError header={t('workspaceSettings.loadFailed')} />
      </PageContainer>
    )
  }

  return (
    <PageContainer variant="fullFlex" className="page-content-motion">
      <SettingsSaveProvider>
        {/* The scroller is nested inside a positioned wrapper so the save bar
            can anchor to the column without scrolling away with the cards. */}
        <div className="relative flex h-0 grow flex-col">
          <div className="h-0 grow overflow-y-auto flex flex-col">
            <PageHeader title={t('workspaceSettings.title')} scrollAway />
            {/* The plan beside the rest, kept on screen while the workspace's
                own cards are read: what the workspace is paying for is the
                frame every other card here sits in. The extra foot leaves the
                save bar room under the last card. */}
            <div className="pb-10">
              <PageColumns stickyAside aside={<PlanSection />}>
                {/* Above the cards: it reports on something that has already
                    happened, and the account it is about arrives below it. */}
                <ConnectLanding
                  connected={connected}
                  connectError={connectError}
                />
                {/* This page is about the workspace you're in; the list of
                    all of them lives at /workspaces, one click from the
                    Switch button in the card below. */}
                <WorkspaceSection />
                <PeopleSection />
                <PlatformsSection
                  focus={reconnecting}
                  askOwner={askOwner}
                  onAskOwnerOpened={() => letGo('ask_owner')}
                />
                <ConnectPlatformsSection focus={connect ?? unfound} />
                {/* Under the tiles that send them: a link is another way of
                    connecting, and this is where they are followed up. */}
                <ConnectInvitesSection
                  openLink={link}
                  onLinkClosed={() => letGo('link')}
                  onViewAccount={(id) =>
                    void navigate({
                      search: { account: id },
                      replace: true,
                    })
                  }
                />
                <IntegrationsSection />
                <DeleteWorkspaceCard />
              </PageColumns>
            </div>
          </div>
          <SettingsSaveBar />
        </div>
      </SettingsSaveProvider>
    </PageContainer>
  )
}
