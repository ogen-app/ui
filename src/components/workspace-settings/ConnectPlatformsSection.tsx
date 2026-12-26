import { memo, useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { LockSimpleIcon } from '@phosphor-icons/react'
import { usePlatformViews } from '@/hooks/usePlatforms'
import { useZernioHealth } from '@/hooks/useZernio'
import { useWorkspace } from '@/hooks/useWorkspaces'
import { connectedAccounts, type PlatformView } from '@/lib/platformDictionary'
import { cn } from '@/lib'
import { Card } from '@/components/ui/card'
import { UpgradeDialog } from '@/components/entitlements/UpgradeDialog'
import { useUpgradeGate } from '@/components/entitlements/useUpgradeGate'
import { useConnectPlatform } from './connectPlatform'

/**
 * Connect Platforms — a tile per platform the workspace could connect but
 * hasn't yet (CON-100). Clicking a tile requests a one-shot Zernio connect
 * link, opens it in a new tab for the OAuth dance, and polls until the
 * account is mirrored back, at which point the platform moves up into
 * Platform Settings. The hand-off itself lives in `useConnectPlatform`,
 * shared with the Reconnect button on a broken platform row. An owner's click
 * asks first who signs in (CON-616): the owner of a workspace is often not
 * the person who holds the account, so they can send that person a link.
 *
 * Two entitlements meet on these tiles (CON-232). A workspace out of
 * *accounts* is sold an upgrade at the click, because it was reaching for one.
 * A workspace whose tier allows only one account **per platform** sees it on
 * the tile before the click — the platform's count, and under it what would
 * add another — and the click opens the same upgrade dialog. It used to be a
 * disabled tile reading "Not in your plan", which hid the count and left the
 * user with a refusal and nothing to do about it.
 */
function ConnectPlatformsSectionComponent({
  focus,
}: {
  /**
   * A platform slug the address singles out — the assistant's
   * `open_connect` (CON-464): its tile is outlined and focused, not pressed.
   */
  focus?: string
}) {
  const { t } = useTranslation()
  const views = usePlatformViews()
  const { data: health, isPending: healthPending } = useZernioHealth()
  // Who is clicking decides what a click does — an owner is asked who signs
  // in, a member goes straight to the sign-in — so a tile waits for the role.
  const roleKnown = !!useWorkspace()
  const { choose, modal } = useConnectPlatform()
  const gate = useUpgradeGate('connected_accounts')
  const several = useUpgradeGate('multiple_accounts_per_platform')

  // Every known platform is offered, connected or not: a workspace can hold
  // several accounts per platform, so a tile never disappears once used.
  // Publisher entries (and health) only gate whether the tiles are clickable
  // — the API omits publishers entirely when the integration isn't
  // configured, and the platforms should stay visible in that case.
  const integrationOff = health?.state === 'disabled'

  return (
    <Card title={t('workspaceSettings.connect.title')} capped>
      {integrationOff && (
        <p className="text-sm text-tertiary-foreground">
          {t('workspaceSettings.connect.integrationOff')}
        </p>
      )}
      {views.length === 0 ? (
        <p className="text-sm text-tertiary-foreground">
          {t('workspaceSettings.connect.noPlatforms')}
        </p>
      ) : (
        // auto-fill keeps tiles at a comfortable minimum width instead of
        // forcing a fixed column count into the 740px card.
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(8.5rem,1fr))] gap-4">
          {views.map((v) => (
            <PlatformTile
              key={v.platform.id}
              view={v}
              focused={v.info.zernioId === focus}
              // An unread health check reads as a healthy one, so a tile would
              // take a click that opens a popup and then fails. They stay
              // visible and inert until the answer is in.
              disabled={integrationOff || healthPending || !roleKnown}
              // A second account on a platform that already has one: the tile
              // says so, and the click is answered by the per-platform dialog
              // rather than by the account count's.
              locked={several.denied && connectedAccounts(v).length > 0}
              onConnect={several.intent(gate.intent(() => choose(v)))}
            />
          ))}
        </ul>
      )}
      {modal}
      <UpgradeDialog gate={gate} />
      <UpgradeDialog gate={several} />
    </Card>
  )
}

/**
 * A clickable tile for one platform — connected or not, since more accounts
 * can always be added. When accounts exist the caption reads "N connected"
 * and slides up out of view on hover/focus, revealing "Connect" underneath.
 */
function PlatformTile({
  view,
  focused = false,
  disabled,
  locked,
  onConnect,
}: {
  view: PlatformView
  focused?: boolean
  disabled: boolean
  /**
   * The tier allows one account per platform, and this one is spoken for. The
   * tile still takes the click — `onConnect` answers it with the upgrade.
   */
  locked: boolean
  onConnect: () => void
}) {
  const { t } = useTranslation()
  const ref = useRef<HTMLButtonElement>(null)
  // A disabled button takes no focus, and the health check that disables
  // every tile is still pending on arrival — so focus lands once it clears.
  useEffect(() => {
    if (focused) ref.current?.scrollIntoView({ block: 'center' })
  }, [focused])
  useEffect(() => {
    if (focused && !disabled) ref.current?.focus({ preventScroll: true })
  }, [focused, disabled])
  const { info } = view
  const Icon = info.icon
  const count = connectedAccounts(view).length
  return (
    <li className="min-w-0">
      <button
        ref={ref}
        type="button"
        onClick={onConnect}
        disabled={disabled}
        className={cn(
          `group w-full h-full bg-secondary px-4 py-6 flex flex-col items-center justify-center gap-2 cursor-pointer
          hover:bg-quaternary transition-colors focus-visible:outline-2 focus-visible:outline-ring
          disabled:cursor-not-allowed disabled:hover:bg-secondary`,
          // Dimmed while the integration is unreachable — that tile has nothing
          // to say and is waiting.
          disabled && 'opacity-50',
          focused && 'outline-2 outline-offset-2 outline-accent',
        )}
      >
        <Icon className="size-8" weight="fill" style={{ color: info.color }} />
        <span className="text-sm font-medium text-center">{info.name}</span>
        {locked ? (
          // The count stays — it is why the tile is locked — and under it
          // the limit and what lifts it, so the tile answers before the click.
          <>
            <span className="text-xs text-tertiary-foreground">
              {t('workspaceSettings.connect.connectedCount', { count })}
            </span>
            <span className="flex items-center gap-1 text-center text-xs text-foreground">
              <LockSimpleIcon size={12} aria-hidden className="shrink-0" />
              {t('workspaceSettings.connect.onePerPlatform')}
            </span>
          </>
        ) : count === 0 ? (
          <span className="text-xs text-tertiary-foreground">
            {t('workspaceSettings.connect.connect')}
          </span>
        ) : (
          <span className="relative block h-4 overflow-hidden text-xs">
            <span
              className="block leading-4 text-tertiary-foreground transition-transform duration-200
                group-hover:-translate-y-full group-focus-visible:-translate-y-full"
            >
              {t('workspaceSettings.connect.connectedCount', { count })}
            </span>
            <span
              className="absolute inset-x-0 top-full block leading-4 text-tertiary-foreground
                transition-transform duration-200
                group-hover:-translate-y-full group-focus-visible:-translate-y-full"
            >
              {t('workspaceSettings.connect.connect')}
            </span>
          </span>
        )}
      </button>
    </li>
  )
}

export const ConnectPlatformsSection = memo(ConnectPlatformsSectionComponent)
