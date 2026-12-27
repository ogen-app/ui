import { Fragment, memo, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { TFunction } from 'i18next'
import {
  ArrowsClockwiseIcon,
  PaperPlaneTiltIcon,
  PlugsIcon,
  PlusIcon,
  WrenchIcon,
} from '@phosphor-icons/react'
import type { PublisherAccount } from '@/types/campaigns'
import { AccountAvatar } from '@/components/ui/account-avatar'
import { SmallHeading } from '@/components/page-primitives/SmallHeading'
import { Button } from '@/components/ui/button'
import { Chip } from '@/components/ui/chip'
import { ModalContainer } from '@/components/ui/modal'
import { StatusBadge } from '@/components/ui/status-badge'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import {
  connectedAccounts,
  type PlatformPostType,
  type PlatformView,
} from '@/lib/platformDictionary'
import { usePlatformViews } from '@/hooks/usePlatforms'
import { useWorkspace } from '@/hooks/useWorkspaces'
import { canManageWorkspace } from '@/types/workspace'
import { Card } from '@/components/ui/card'
import { cn } from '@/lib'
import { AutoPublishControl } from './AutoPublishControl'
import { useConnectPlatform } from './connectPlatform'
import { focusedAccount } from '@/lib/platformFocus'
import { DisconnectAccountDialog } from './DisconnectAccountDialog'
import { SettingsRow } from './SettingsRow'
import { ChatTypePill } from '@/components/telegram/chat'
import { chatSubline } from '@/lib/telegramPost'
import { chatHandle } from '@/lib/telegramText'
import { PinterestAccountSettings } from '@/components/pinterest/PinterestAccountSettings'
import { PINTEREST } from '@/lib/pinterest'

/**
 * Platform Settings — one row per platform the workspace has actually
 * connected. Platforms without a connected account live in the
 * "Connect Platforms" grid instead (ConnectPlatformsSection).
 */
function PlatformsSectionComponent({
  focus,
  askOwner,
  onAskOwnerOpened,
}: {
  /**
   * The account to single out, from the address — a reconnect link or the
   * assistant's `open_connect` (CON-464). Its platform stands in when the
   * account isn't one of the rows. `quiet` only points at it: a broken one
   * is not asked about (Sent links' View account, CON-616).
   */
  focus?: { accountId?: string; platform?: string; quiet?: boolean }
  /**
   * An account to ask its owner to reconnect, from the address — the expiry
   * email's second button (`?ask_owner=`, CON-616). Opens the link's form
   * once its row is here; owners only.
   */
  askOwner?: string
  /** The form `askOwner` asked for is open: the address can let go of it. */
  onAskOwnerOpened?: () => void
}) {
  const { t } = useTranslation()
  const views = usePlatformViews()
  const connected = views.filter((v) => v.connectedPublishers.length > 0)
  const { start, askOwner: ask, modal } = useConnectPlatform()
  const focused = focusedAccount(connected, focus)
  const workspace = useWorkspace()
  const owner = workspace ? canManageWorkspace(workspace.role) : false

  // Once the account is listed and the caller is known to be an owner. A
  // member following the email's link stays on the page with nothing opened:
  // links are the owner's to send.
  const asked = owner && askOwner ? findAccount(connected, askOwner) : null
  useEffect(() => {
    if (!asked) return
    ask(asked.view, asked.account)
    onAskOwnerOpened?.()
    // Once per account the address names; `ask` is a fresh closure each render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [asked?.account.id])

  return (
    <Card title={t('workspaceSettings.platforms.title')} capped>
      {connected.length === 0 ? (
        <p className="text-sm text-tertiary-foreground">
          {t('workspaceSettings.platforms.empty')}
        </p>
      ) : (
        // Every row gets a separator above it: the ul's own top border covers
        // the first row, divide-y the rest; pt-6 restores the first row's gap
        // (SettingsRow zeroes it via first:pt-0).
        <ul className="flex flex-col border-t border-border pt-6 divide-y divide-border">
          {connected.map((v) => (
            <PlatformRow
              key={v.platform.id}
              view={v}
              focusedAccountId={
                focused?.view === v ? focused.accountId : undefined
              }
              quiet={focus?.quiet}
              // Only a Telegram Fix names a chat; every other reconnect is
              // the platform's own sign-in.
              onReconnect={(chat) =>
                chat === undefined ? start(v) : start(v, chat)
              }
              // A link hands a platform sign-in to someone else; Telegram
              // has none to hand.
              onAskOwner={
                owner && v.platform.connect_mode !== 'telegram_bot'
                  ? (account) => ask(v, account)
                  : undefined
              }
            />
          ))}
        </ul>
      )}
      {modal}
    </Card>
  )
}

/** The connected account with this id, and its platform. */
function findAccount(
  views: PlatformView[],
  id: string,
): { view: PlatformView; account: PublisherAccount } | null {
  for (const view of views) {
    const account = connectedAccounts(view).find((a) => a.id === id)
    if (account) return { view, account }
  }
  return null
}

/**
 * Platform-level trouble: the publisher is degraded or switched off server
 * side. Neither is something the user can re-authorize their way out of, so
 * this is a sentence above the row rather than a state on the account's
 * button — see `AccountRow` for the one that is.
 */
function platformNotice(view: PlatformView, t: TFunction): string {
  const publisher = view.connectedPublishers[0]
  if (publisher.state === 'degraded') {
    return t('workspaceSettings.platforms.status.degradedMessage', {
      publisher: publisher.name,
    })
  }
  if (publisher.state === 'disabled') {
    return t('workspaceSettings.platforms.status.disabledMessage')
  }
  return ''
}

/**
 * One connected platform: the connected accounts, auto-publish, and the content
 * types the platform can publish — stacked full-width.
 *
 * No heading. The platform's name and its "Connected" badge used to sit above
 * all this, saying twice over what the account below already shows — the
 * account carries the platform's mark on its avatar, and its own button
 * carries the connection state.
 *
 * There were two more fields here, Cadence and Constraints, reading "Coming
 * soon" against seeded stand-in prose. They are gone rather than waiting: the
 * platform enforces neither, nothing was ever going to fill them, and two
 * permanently empty rows on every platform only made the row longer.
 */
function PlatformRow({
  view,
  focusedAccountId,
  quiet,
  onReconnect,
  onAskOwner,
}: {
  view: PlatformView
  focusedAccountId?: string
  quiet?: boolean
  /** `chat`: a Telegram Fix — the chat's @handle, or `null` when private. */
  onReconnect: (chat?: string | null) => void
  onAskOwner?: (account: PublisherAccount) => void
}) {
  const { t } = useTranslation()
  const accounts = connectedAccounts(view)
  const notice = platformNotice(view, t)
  const telegram = view.platform.connect_mode === 'telegram_bot'

  return (
    <SettingsRow description={notice ? <p>{notice}</p> : undefined}>
      {accounts.length > 0 && (
        <ConnectedAccounts
          view={view}
          accounts={accounts}
          focusedAccountId={focusedAccountId}
          quiet={quiet}
          onReconnect={onReconnect}
          onAskOwner={onAskOwner}
        />
      )}
      {/* A Telegram workspace connects chats one at a time, and the Connect
          grid no longer shows a platform that has one — so the next chat is
          added here. */}
      {telegram && (
        <div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onReconnect()}
          >
            <PlusIcon />
            <span>{t('telegram.settings.addChat')}</span>
          </Button>
        </div>
      )}
      <AutoPublishControl view={view} />
      <PostTypeChips view={view} />
    </SettingsRow>
  )
}

/**
 * Content types the platform can publish — the union across every connected
 * publisher, since the workspace can post through any of them.
 */
function PostTypeChips({ view }: { view: PlatformView }) {
  const { t } = useTranslation()
  const supported = new Set(
    view.connectedPublishers.flatMap((p) => p.supported_post_types),
  )
  const items = view.allowed.filter((pt) => supported.has(pt.slug))

  return (
    <ChipGroup
      label={t('workspaceSettings.platforms.contentTypes')}
      items={items}
      emptyText={t('workspaceSettings.platforms.contentTypesEmpty')}
    />
  )
}

/** A labeled row of chips, or `emptyText` when there are none. */
function ChipGroup({
  label,
  items,
  emptyText,
}: {
  label: string
  items: PlatformPostType[]
  emptyText: string
}) {
  return (
    <div className="flex flex-col gap-1.5">
      {/* A heading over the chips, the same as the People card's
          "Workspace members" — not a field label, since nothing here is a
          field. */}
      <SmallHeading as="h3">{label}</SmallHeading>
      {items.length === 0 ? (
        <div className="h-10 py-1 border-b border-transparent flex items-center gap-2 flex-wrap">
          <span className="text-sm leading-4 text-primary-foreground">
            {emptyText}
          </span>
        </div>
      ) : (
        <ul className="flex flex-wrap gap-1.5">
          {items.map((pt) => (
            <li key={pt.slug}>
              <Chip>{pt.label}</Chip>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

/**
 * The accounts connected for this platform, across every publisher — a
 * full-width block above the two-column body.
 */
function ConnectedAccounts({
  view,
  accounts,
  focusedAccountId,
  quiet,
  onReconnect,
  onAskOwner,
}: {
  view: PlatformView
  accounts: PublisherAccount[]
  focusedAccountId?: string
  quiet?: boolean
  onReconnect: (chat?: string | null) => void
  onAskOwner?: (account: PublisherAccount) => void
}) {
  // A Pinterest account carries its default board and link tagging under it
  // (CON-591) — one account's settings, not the platform's.
  const pinterest = view.info.zernioId === PINTEREST
  return (
    <ul className="flex flex-col gap-3 min-w-0">
      {accounts.map((a) => (
        <Fragment key={a.id}>
          <AccountRow
            view={view}
            account={a}
            focused={a.id === focusedAccountId}
            quiet={quiet}
            onReconnect={onReconnect}
            onAskOwner={onAskOwner ? () => onAskOwner(a) : undefined}
          />
          {pinterest && a.is_active && (
            <li className="min-w-0 border-b border-border pb-4">
              <PinterestAccountSettings account={a} />
            </li>
          )}
        </Fragment>
      ))}
    </ul>
  )
}

/**
 * Avatar, then display name over handle, then the connection's state and the
 * control that ends it.
 *
 * The state is a plain badge rather than anything pressable: "Connected" is
 * something the row reports, and putting it in a border would offer a button
 * that does nothing.
 *
 * An account that has gone inactive on the platform can't receive posts, and
 * re-authorizing is what fixes it — so that row offers Reconnect in the badge's
 * place, and keeps its disconnect control either way, because a broken
 * connection you can't remove is a dead end.
 *
 * Disconnect hangs off the account, not the platform row: the endpoint takes
 * an account id, and a platform can hold several accounts (CON-150), so a
 * per-platform control would have had nothing unambiguous to delete.
 */
function AccountRow({
  view,
  account,
  focused = false,
  quiet = false,
  onReconnect,
  onAskOwner,
}: {
  view: PlatformView
  account: PublisherAccount
  /**
   * Singled out by the address: outlined, scrolled to, and its Reconnect
   * button focused. A broken one also asks first (CON-480) — the dialog
   * names what happens and CONTINUE is the user's click; nothing here starts
   * the flow on its own, because it leaves the app.
   */
  focused?: boolean
  /** Singled out only to be seen: the broken one is not asked about. */
  quiet?: boolean
  onReconnect: (chat?: string | null) => void
  /**
   * Send whoever owns the account a link to reconnect it (CON-616) — for an
   * owner, on a connection that is broken or that the expiry sweep flags as
   * expiring (CON-628). The owner of the workspace is often not the person
   * who can sign in to the account.
   */
  onAskOwner?: () => void
}) {
  const { t } = useTranslation()
  const [confirming, setConfirming] = useState(false)
  // A Telegram chat has no sign-in: it is broken when the bot has lost its
  // admin rights, which Fix mends in a dialog on this page — so it neither
  // leaves the app nor asks first.
  const telegram = view.platform.connect_mode === 'telegram_bot'
  const botLost = telegram && !!account.publish_issue
  const broken = !account.is_active || botLost
  // Still working, but the sweep says it soon won't (CON-628): not a reason
  // to reconnect now, but the moment to ask whoever owns it.
  const expiring = !broken && account.connection_stage === 'expiring_soon'
  const asks = broken && !telegram && !quiet
  // Arriving at a broken account asks once; CANCEL leaves the row singled
  // out with its button focused, as before the dialog existed. Opened when
  // the row becomes focused — during render, so there is no effect to run.
  const [asking, setAsking] = useState(focused && asks)
  const [wasFocused, setWasFocused] = useState(focused)
  if (focused !== wasFocused) {
    setWasFocused(focused)
    // Opens for a broken account the address names, and closes when the
    // address moves on, so an old dialog never outlives its account.
    setAsking(focused && asks)
  }
  const name = account.display_name || account.username
  const reconnect = () =>
    onReconnect(telegram ? chatHandle(account.username) : undefined)
  const rowRef = useRef<HTMLLIElement>(null)
  const reconnectRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!focused) return
    rowRef.current?.scrollIntoView({ block: 'center' })
  }, [focused])

  // The open dialog holds the focus: a background Reconnect focused under it
  // would start the flow on Enter without the asking. Once it closes, the
  // focus comes back to the row's button.
  useEffect(() => {
    if (!focused || asking) return
    // A healthy account has no Reconnect button; the row takes the focus.
    ;(reconnectRef.current ?? rowRef.current)?.focus({ preventScroll: true })
  }, [focused, asking])

  return (
    <li
      ref={rowRef}
      tabIndex={focused ? -1 : undefined}
      className={cn(
        'flex items-center gap-3 min-w-0',
        focused &&
          'rounded-md bg-accent/5 outline-2 -outline-offset-2 outline-accent',
      )}
    >
      <AccountAvatar
        src={account.avatar_url}
        name={name}
        platform={view.info}
      />
      <div className="flex flex-col items-start min-w-0 flex-1">
        {/* The row's headline now that the platform heading is gone — it
            carries the weight that heading used to. */}
        <div className="flex w-full min-w-0 items-center gap-2">
          <p className="min-w-0 text-base font-medium truncate text-left">
            {name}
          </p>
          {telegram && <ChatTypePill chatType={account.chat_type} />}
        </div>
        <p className="w-full text-xs text-tertiary-foreground truncate text-left">
          {telegram ? chatSubline(account, t) : `@${account.username}`}
        </p>
      </div>

      {broken && (
        <span className="shrink-0 text-xs text-warning-ink">
          {botLost
            ? t('telegram.settings.botLost')
            : t('workspaceSettings.platforms.needsReconnect')}
        </span>
      )}
      {expiring && (
        <span className="shrink-0 text-xs text-warning-ink">
          {t('workspaceSettings.platforms.expiresSoon')}
        </span>
      )}
      {broken ? (
        <Button
          ref={reconnectRef}
          type="button"
          variant="outline"
          size="sm"
          className="shrink-0"
          onClick={reconnect}
        >
          {telegram ? <WrenchIcon /> : <ArrowsClockwiseIcon />}
          <span>
            {telegram
              ? t('telegram.settings.fix')
              : t('workspaceSettings.platforms.reconnect')}
          </span>
        </Button>
      ) : (
        <StatusBadge
          tone="positive"
          label={t('workspaceSettings.platforms.status.connected')}
          className="shrink-0"
        />
      )}

      {/* After Reconnect, as board 3A has it: the owner's own fix first. */}
      {(broken || expiring) && onAskOwner && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="shrink-0"
          onClick={onAskOwner}
        >
          <PaperPlaneTiltIcon />
          <span>{t('workspaceSettings.connectLinks.askOwner')}</span>
        </Button>
      )}
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="smIcon"
            // Red on the way out, not at rest: disconnecting is destructive,
            // but a permanently red control next to a healthy account reads
            // as a warning about the account itself.
            className="shrink-0 hover:text-destructive"
            onClick={() => setConfirming(true)}
            aria-label={t('workspaceSettings.platforms.disconnectAccount', {
              name,
            })}
          >
            <PlugsIcon className="size-5" weight="regular" />
          </Button>
        </TooltipTrigger>
        <TooltipContent>
          {t('workspaceSettings.platforms.disconnectTooltip')}
        </TooltipContent>
      </Tooltip>

      <ModalContainer
        isOpen={asking}
        onClose={() => setAsking(false)}
        title={t('workspaceSettings.platforms.reconnectDialog.title', {
          platform: view.info.name,
        })}
        size="default"
      >
        <div className="flex flex-col gap-5">
          <p className="text-sm">
            {t('workspaceSettings.platforms.reconnectDialog.body', {
              platform: view.info.name,
            })}
          </p>
          <div className="flex gap-2">
            <Button
              type="button"
              onClick={() => {
                setAsking(false)
                reconnect()
              }}
            >
              {t('workspaceSettings.platforms.reconnectDialog.continue', {
                platform: view.info.name,
              })}
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={() => setAsking(false)}
            >
              {t('workspaceSettings.platforms.reconnectDialog.cancel')}
            </Button>
          </div>
        </div>
      </ModalContainer>

      <DisconnectAccountDialog
        account={account}
        platform={view.info}
        isOpen={confirming}
        onClose={() => setConfirming(false)}
      />
    </li>
  )
}

export const PlatformsSection = memo(PlatformsSectionComponent)
