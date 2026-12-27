import { memo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { TFunction } from 'i18next'
import {
  ArrowsClockwiseIcon,
  ClockIcon,
  CopyIcon,
  DotsThreeIcon,
  EnvelopeSimpleIcon,
  InfoIcon,
  LinkSimpleIcon,
  PaperPlaneTiltIcon,
  XCircleIcon,
  XIcon,
} from '@phosphor-icons/react'
import { SentIcon } from '@hugeicons/core-free-icons'
import { AccountAvatar } from '@/components/ui/account-avatar'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Explainer } from '@/components/page-primitives/Explainer'
import { SmallHeading } from '@/components/page-primitives/SmallHeading'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { ModalContainer } from '@/components/ui/modal'
import { StatusBadge, StatusDot } from '@/components/ui/status-badge'
import { Spinner } from '@/components/ui/spinner'
import {
  useConnectInvite,
  useConnectInvites,
  useCopyConnectInviteLink,
  useCreateConnectInvite,
  useDismissConnectInvite,
  useExtendConnectInvite,
  useResendConnectInvite,
  useRevokeConnectInvite,
} from '@/hooks/useConnectInvites'
import { useWorkspace } from '@/hooks/useWorkspaces'
import { cn } from '@/lib'
import { counted, formatDate, formatRelative } from '@/lib/intl'
import {
  getPlatformByZernioId,
  type PlatformInfo,
} from '@/lib/platformDictionary'
import { toast } from '@/stores/toastStore'
import {
  DEFAULT_CONNECT_INVITE_LIFETIME,
  isUsable,
  type ConnectInvite,
  type ConnectInviteEvent,
} from '@/types/connectInvites'
import { canManageWorkspace } from '@/types/workspace'
import { useConnectPlatform } from './connectPlatform'
import {
  STATUS_TONE,
  copyErrorMessage,
  daysUntil,
  eventLabel,
  eventTone,
  failureReason,
  inviteErrorMessage,
  recipientLabel,
  statusLabel,
} from './connectLinks'

/** Where View account lands: the account's row in Platform Settings. */
export type ViewAccount = (accountId: string, platform: string) => void

/**
 * Sent links — the connect links the workspace's owners have sent (CON-616),
 * newest first, each with where it stands and what can still be done with it.
 *
 * **Owners only**, like the links themselves: every route is `requireOwner`,
 * so for a member this card is not drawn and its query never fires, the same
 * as the People card's invitations.
 *
 * The server's default list leaves out dismissed links and those closed more
 * than 30 days ago; "Show N older links" swaps in the whole of it.
 */
function ConnectInvitesSectionComponent({
  openLink,
  onLinkClosed,
  onViewAccount,
}: {
  /** A link to open the details of, from the address (`?link=`, a notification). */
  openLink?: string
  /** The details opened from the address closed: the address can let go of it. */
  onLinkClosed?: () => void
  onViewAccount: ViewAccount
}) {
  const { t } = useTranslation()
  const workspace = useWorkspace()
  const owner = workspace ? canManageWorkspace(workspace.role) : false
  const recent = useConnectInvites(owner)
  const all = useConnectInvites(owner, true)
  const [showAll, setShowAll] = useState(false)
  const [details, setDetails] = useState<string | null>(null)
  const { sendLink, showReady, modal } = useConnectPlatform()
  const again = useCreateConnectInvite()
  const [sendingAgain, setSendingAgain] = useState<string | null>(null)

  // Send again: a new link to the same person, with the same note, for the
  // default lifetime — and the same account, for a reconnect. The new one
  // is emailed when the old one had an address, and shown as ready to copy.
  const sendAgain = (invite: ConnectInvite) => {
    // One at a time: a second call would take over the first one's
    // callbacks, and its ready link would never be shown.
    if (again.isPending) return
    const platform =
      getPlatformByZernioId(invite.platform)?.name ?? invite.platform
    setSendingAgain(invite.id)
    again.mutate(
      {
        platform: invite.platform,
        reconnectAccountId: invite.reconnectAccount?.id,
        recipientName: invite.recipientName || undefined,
        recipientEmail: invite.recipientEmail || undefined,
        note: invite.note || undefined,
        expiresInDays: DEFAULT_CONNECT_INVITE_LIFETIME,
      },
      {
        onSuccess: (created) => showReady(created),
        onError: (err) => toast.error(inviteErrorMessage(t, err, platform)),
        onSettled: () => setSendingAgain(null),
      },
    )
  }

  if (!owner) return null

  const shown = (showAll ? all.data : recent.data) ?? []
  const older = Math.max(
    0,
    (all.data?.length ?? 0) - (recent.data?.length ?? 0),
  )
  const detailsId = details ?? openLink ?? null

  return (
    <Card
      title={t('workspaceSettings.connectLinks.title')}
      capped
      action={{
        label: t('workspaceSettings.connectLinks.sendLink'),
        icon: SentIcon,
        onClick: () => sendLink(),
      }}
    >
      <Explainer id="connect-links">
        {t('workspaceSettings.connectLinks.explainer')}
      </Explainer>
      {recent.isPending ? (
        <p className="text-sm text-tertiary-foreground">
          {t('common.loading')}
        </p>
      ) : recent.isError ? (
        <p className="text-sm text-foreground">
          {t('workspaceSettings.connectLinks.loadFailed')}
        </p>
      ) : shown.length === 0 ? (
        <p className="text-sm text-foreground">
          {t('workspaceSettings.connectLinks.empty')}
        </p>
      ) : (
        <ul className="flex flex-col divide-y divide-border">
          {shown.map((invite) => (
            <InviteRow
              key={invite.id}
              invite={invite}
              onDetails={() => setDetails(invite.id)}
              onViewAccount={onViewAccount}
              sendingAgain={sendingAgain === invite.id}
              sendAgainBusy={again.isPending}
              // A reconnect whose account is gone has nothing left to renew:
              // sent again, it would quietly become a link that adds a new
              // account instead. It can only be dismissed.
              onSendAgain={
                invite.kind === 'reconnect' && !invite.reconnectAccount
                  ? undefined
                  : () => sendAgain(invite)
              }
            />
          ))}
        </ul>
      )}
      {(older > 0 || showAll) && (
        <div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setShowAll((v) => !v)}
          >
            {showAll
              ? t('workspaceSettings.connectLinks.showRecent')
              : t('workspaceSettings.connectLinks.showOlder', counted(older))}
          </Button>
        </div>
      )}
      {detailsId && (
        <ConnectInviteDetailsModal
          id={detailsId}
          onViewAccount={onViewAccount}
          onClose={() => {
            // The address's link goes too, or it would open again from
            // under the one just closed.
            if (openLink) onLinkClosed?.()
            setDetails(null)
          }}
        />
      )}
      {modal}
    </Card>
  )
}

/**
 * One link: its mark, who it is for, the facts under that, its status, the
 * one thing most worth doing with it now, and a menu for the rest.
 */
function InviteRow({
  invite,
  onDetails,
  onViewAccount,
  sendingAgain,
  sendAgainBusy,
  onSendAgain,
}: {
  invite: ConnectInvite
  onDetails: () => void
  onViewAccount: ViewAccount
  sendingAgain: boolean
  /** Another link is being sent again. */
  sendAgainBusy: boolean
  /** Absent when this link can't be sent again. */
  onSendAgain?: () => void
}) {
  const { t } = useTranslation()
  const info = getPlatformByZernioId(invite.platform)
  const platform = info?.name ?? invite.platform
  const who = recipientLabel(t, invite)
  const [revoking, setRevoking] = useState(false)
  const copy = useCopyConnectInviteLink()
  const resend = useResendConnectInvite()
  const extend = useExtendConnectInvite()
  const dismiss = useDismissConnectInvite()
  const usable = isUsable(invite.status)
  const closedForGood =
    invite.status === 'connected' || invite.status === 'revoked'
  const account = invite.account
  // An expired row has Send again and its ✕, and no menu (board 1B).
  const expired = invite.status === 'expired'

  const failed = (err: unknown) =>
    toast.error(inviteErrorMessage(t, err, platform))

  return (
    <li className="flex min-w-0 items-center gap-3 py-4 first:pt-0 last:pb-0">
      <InviteMark invite={invite} info={info} />
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex min-w-0 items-center gap-2">
          <span className="truncate text-sm font-medium">
            {/* The connected account once there is one, as board 1B names
                its row; until then who the link is for. */}
            {invite.status === 'connected' && account
              ? t('workspaceSettings.connectLinks.row.connectedTitle', {
                  account: account.name,
                  platform,
                })
              : invite.kind === 'reconnect'
                ? t('workspaceSettings.connectLinks.row.reconnectTitle', {
                    account: invite.reconnectAccount?.name ?? who,
                    platform,
                  })
                : t('workspaceSettings.connectLinks.row.title', {
                    name: who,
                    platform,
                  })}
          </span>
          {invite.kind === 'reconnect' && (
            <span className="shrink-0 rounded-sm bg-tertiary px-1.5 py-0.5 text-xs text-tertiary-foreground">
              {t('workspaceSettings.connectLinks.row.reconnectTag')}
            </span>
          )}
        </div>
        <InviteFacts invite={invite} platform={platform} />
      </div>

      <StatusBadge
        tone={STATUS_TONE[invite.status]}
        label={statusLabel(t, invite.status)}
        className="shrink-0"
      />

      {usable ? (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="shrink-0"
          loading={copy.isPending}
          onClick={() =>
            copy.mutate(invite.id, {
              onSuccess: () => toast.success(t('common.copied')),
              onError: (err) => toast.error(copyErrorMessage(t, err, platform)),
            })
          }
        >
          <CopyIcon />
          <span>{t('workspaceSettings.connectLinks.row.copy')}</span>
        </Button>
      ) : invite.status === 'connected' && account ? (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="shrink-0"
          onClick={() => onViewAccount(account.id, invite.platform)}
        >
          {t('workspaceSettings.connectLinks.row.viewAccount')}
        </Button>
      ) : invite.status === 'expired' && onSendAgain ? (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="shrink-0"
          loading={sendingAgain}
          disabled={sendAgainBusy}
          onClick={onSendAgain}
        >
          <PaperPlaneTiltIcon />
          <span>{t('workspaceSettings.connectLinks.row.sendAgain')}</span>
        </Button>
      ) : null}

      {expired && (
        <Button
          type="button"
          variant="ghost"
          size="smIcon"
          className="shrink-0"
          loading={dismiss.isPending}
          aria-label={t('workspaceSettings.connectLinks.row.dismiss', {
            name: who,
          })}
          onClick={() => dismiss.mutate(invite.id, { onError: failed })}
        >
          <XIcon />
        </Button>
      )}

      {!expired && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="smIcon"
              className="shrink-0"
              aria-label={t('workspaceSettings.connectLinks.row.more', {
                name: who,
              })}
            >
              <DotsThreeIcon weight="bold" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" sideOffset={4}>
            {usable && invite.recipientEmail && (
              <DropdownMenuItem
                onSelect={() =>
                  resend.mutate(invite.id, {
                    onSuccess: () =>
                      toast.success(
                        t('workspaceSettings.connectLinks.toast.resent', {
                          email: invite.recipientEmail,
                        }),
                      ),
                    onError: failed,
                  })
                }
              >
                <EnvelopeSimpleIcon />
                {t('workspaceSettings.connectLinks.menu.resend')}
              </DropdownMenuItem>
            )}
            {!closedForGood && (
              <DropdownMenuItem
                onSelect={() =>
                  extend.mutate(invite.id, {
                    onSuccess: (updated) =>
                      toast.success(
                        t('workspaceSettings.connectLinks.toast.extended', {
                          date: formatDate(updated.expiresAt, {
                            day: 'numeric',
                            month: 'short',
                          }),
                        }),
                      ),
                    onError: failed,
                  })
                }
              >
                <ClockIcon />
                {t('workspaceSettings.connectLinks.menu.extend')}
              </DropdownMenuItem>
            )}
            <DropdownMenuItem onSelect={onDetails}>
              <InfoIcon />
              {t('workspaceSettings.connectLinks.menu.details')}
            </DropdownMenuItem>
            {!closedForGood && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  variant="destructive"
                  onSelect={() => setRevoking(true)}
                >
                  <XCircleIcon />
                  {t('workspaceSettings.connectLinks.menu.revoke')}
                </DropdownMenuItem>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      )}

      <RevokeDialog
        open={revoking}
        invite={invite}
        onClose={() => setRevoking(false)}
      />
    </li>
  )
}

/**
 * The row's mark: a square for a link — the shape the People card gives an
 * invitation, "not here yet" — with the platform in its corner, and the
 * account's own picture once the link has connected one.
 */
function InviteMark({
  invite,
  info,
}: {
  invite: ConnectInvite
  info: PlatformInfo | undefined
}) {
  if (invite.status === 'connected' && invite.account) {
    return (
      <AccountAvatar
        src={invite.account.avatarUrl}
        name={invite.account.name}
        platform={info}
        className="size-9"
      />
    )
  }
  const Glyph =
    invite.status === 'expired'
      ? ClockIcon
      : invite.kind === 'reconnect'
        ? ArrowsClockwiseIcon
        : LinkSimpleIcon
  const Platform = info?.icon
  return (
    <span className="relative flex size-9 shrink-0 items-center justify-center bg-secondary">
      <Glyph className="size-4 text-tertiary-foreground" aria-hidden />
      {Platform && (
        <span className="absolute -right-1 -bottom-1 flex size-4 items-center justify-center rounded-[4px] bg-primary">
          <Platform
            weight="fill"
            className="size-3"
            style={{ color: info.color }}
            aria-hidden
          />
        </span>
      )}
    </span>
  )
}

/** One fact under a row's title, in the colour of what it says. */
type Fact = { text: string; tone?: 'danger' | 'warn' }

/** Under the title: who it went to, who sent it, and where it stands in time. */
function InviteFacts({
  invite,
  platform,
}: {
  invite: ConnectInvite
  platform: string
}) {
  const { t } = useTranslation()
  const facts = rowFacts(t, invite, platform)
  return (
    <span className="truncate text-xs text-foreground">
      {facts.map((f, i) => (
        <span key={i}>
          {i > 0 && ' · '}
          <span
            className={cn(
              f.tone === 'danger' && 'text-destructive',
              f.tone === 'warn' && 'text-warning-ink',
            )}
          >
            {f.text}
          </span>
        </span>
      ))}
    </span>
  )
}

/**
 * A row's line, by status, as board 1B draws it: a live link says where it
 * went, who sent it and how long it has left; a failed one why, in red; an
 * expired one whether it was ever opened, in warning ink; a connected one who
 * connected it, and when.
 */
function rowFacts(
  t: TFunction,
  invite: ConnectInvite,
  platform: string,
): Fact[] {
  const name = recipientLabel(t, invite)
  const timeLeft = (tone?: Fact['tone']): Fact => {
    const left = daysUntil(invite.expiresAt)
    return {
      text:
        left <= 0
          ? t('workspaceSettings.connectLinks.row.expiresToday')
          : t('workspaceSettings.connectLinks.row.daysLeft', counted(left)),
      tone,
    }
  }
  // The address, unless the title already is it; a link with none was copied.
  const address: Fact | null = !invite.recipientEmail
    ? { text: t('workspaceSettings.connectLinks.row.noEmail') }
    : invite.emailStatus === 'bounced'
      ? {
          text: t('workspaceSettings.connectLinks.row.bounced'),
          tone: 'danger',
        }
      : invite.recipientName || invite.kind === 'reconnect'
        ? { text: invite.recipientEmail }
        : null
  const sentBy: Fact | null = invite.createdBy.name
    ? {
        text: t('workspaceSettings.connectLinks.row.sentBy', {
          name: invite.createdBy.name,
        }),
      }
    : null
  switch (invite.status) {
    case 'connected':
      return [
        {
          text: t('workspaceSettings.connectLinks.row.connectedBy', {
            name,
            when: ago(invite.usedAt ?? invite.createdAt),
          }),
        },
      ]
    case 'failed':
      return [
        {
          text: failureReason(t, invite.lastErrorCode, platform),
          tone: 'danger',
        },
        timeLeft('danger'),
      ]
    case 'expired': {
      const days = Math.max(0, -daysUntil(invite.expiresAt))
      return [
        {
          text: invite.openedAt
            ? t('workspaceSettings.connectLinks.row.openedUnused')
            : t('workspaceSettings.connectLinks.row.neverOpened'),
          tone: 'warn',
        },
        {
          text:
            days === 0
              ? t('workspaceSettings.connectLinks.row.expiredToday')
              : t(
                  'workspaceSettings.connectLinks.row.expiredAgo',
                  counted(days),
                ),
          tone: 'warn',
        },
      ]
    }
    case 'revoked':
      return [
        address,
        sentBy,
        { text: t('workspaceSettings.connectLinks.row.revoked') },
      ].filter((f): f is Fact => !!f)
    default:
      // A reconnect's title names the account, so its line names the person.
      return (
        invite.kind === 'reconnect'
          ? [
              invite.recipientName ? { text: invite.recipientName } : null,
              address,
              timeLeft(),
            ]
          : [address, sentBy, timeLeft()]
      ).filter((f): f is Fact => !!f)
  }
}

/** How long ago, in the largest whole unit: "2 hours ago", "3 days ago". */
function ago(iso: string, now = Date.now()): string {
  const minutes = Math.max(1, Math.round((now - Date.parse(iso)) / 60_000))
  if (minutes < 60) return formatRelative(-minutes, 'minute')
  const hours = Math.round(minutes / 60)
  if (hours < 24) return formatRelative(-hours, 'hour')
  return formatRelative(-Math.round(hours / 24), 'day')
}

function RevokeDialog({
  open,
  invite,
  onClose,
}: {
  open: boolean
  invite: ConnectInvite
  onClose: () => void
}) {
  const { t } = useTranslation()
  const revoke = useRevokeConnectInvite()
  const platform =
    getPlatformByZernioId(invite.platform)?.name ?? invite.platform
  return (
    <ModalContainer
      isOpen={open}
      onClose={onClose}
      title={t('workspaceSettings.connectLinks.revoke.title')}
      size="default"
    >
      <div className="flex flex-col gap-5">
        <p className="text-sm">
          {t('workspaceSettings.connectLinks.revoke.body', {
            name: recipientLabel(t, invite),
            platform,
          })}
        </p>
        <div className="flex gap-2">
          <Button
            type="button"
            variant="destructiveInverted"
            loading={revoke.isPending}
            disabled={revoke.isPending}
            onClick={() =>
              revoke.mutate(invite.id, {
                onSuccess: () => {
                  toast.success(
                    t('workspaceSettings.connectLinks.toast.revoked'),
                  )
                  onClose()
                },
                onError: (err) =>
                  toast.error(inviteErrorMessage(t, err, platform)),
              })
            }
          >
            {t('workspaceSettings.connectLinks.revoke.confirm')}
          </Button>
          <Button type="button" variant="ghost" onClick={onClose}>
            {t('workspaceSettings.connectLinks.revoke.keep')}
          </Button>
        </div>
      </div>
    </ModalContainer>
  )
}

/**
 * One link in full: what it is, who sent it to whom with what note, and what
 * happened to it, oldest first, each dot in the colour of the status it led to.
 */
export function ConnectInviteDetailsModal({
  id,
  onClose,
  onViewAccount,
}: {
  id: string
  onClose: () => void
  onViewAccount: ViewAccount
}) {
  const { t } = useTranslation()
  const { data, isPending, isError } = useConnectInvite(id)
  const copy = useCopyConnectInviteLink()
  const invite = data?.invite
  const account = invite?.account
  const platform = invite
    ? (getPlatformByZernioId(invite.platform)?.name ?? invite.platform)
    : ''
  const when = (iso: string) =>
    formatDate(iso, {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      hour: 'numeric',
      minute: '2-digit',
    }) ?? ''

  return (
    <ModalContainer
      isOpen
      onClose={onClose}
      title={
        invite
          ? t('workspaceSettings.connectLinks.details.title', {
              platform,
              name: recipientLabel(t, invite),
            })
          : t('workspaceSettings.connectLinks.menu.details')
      }
      size="default"
    >
      {isPending ? (
        <div role="status" className="flex justify-center py-6">
          <Spinner tone="onSurface" className="w-20" />
          <span className="sr-only">{t('common.loading')}</span>
        </div>
      ) : isError || !invite ? (
        <div className="flex flex-col gap-5">
          <p className="text-sm">
            {t('workspaceSettings.connectLinks.details.notFound')}
          </p>
          <div className="flex justify-end">
            <Button type="button" variant="outline" onClick={onClose}>
              {t('common.close')}
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-6">
          <dl className="grid grid-cols-[max-content_1fr] gap-x-6 gap-y-2 text-sm">
            <dt className="text-tertiary-foreground">
              {t('workspaceSettings.connectLinks.details.status')}
            </dt>
            <dd>
              <StatusBadge
                tone={STATUS_TONE[invite.status]}
                label={statusLabel(t, invite.status)}
              />
            </dd>
            <dt className="text-tertiary-foreground">
              {invite.kind === 'reconnect'
                ? t('workspaceSettings.connectLinks.details.renews')
                : t('workspaceSettings.connectLinks.details.connected')}
            </dt>
            <dd className="min-w-0 truncate">
              {accountLine(
                invite.kind === 'reconnect'
                  ? invite.reconnectAccount?.name
                  : invite.account?.name,
                platform,
              )}
            </dd>
            <dt className="text-tertiary-foreground">
              {t('workspaceSettings.connectLinks.details.sentBy')}
            </dt>
            <dd className="min-w-0 truncate">{invite.createdBy.name || '—'}</dd>
            <dt className="text-tertiary-foreground">
              {t('workspaceSettings.connectLinks.details.sentTo')}
            </dt>
            <dd className="min-w-0 break-words">
              {invite.recipientEmail || invite.recipientName || '—'}
            </dd>
            <dt className="text-tertiary-foreground">
              {t('workspaceSettings.connectLinks.details.note')}
            </dt>
            <dd className="min-w-0 break-words whitespace-pre-line">
              {invite.note || '—'}
            </dd>
          </dl>

          <section className="flex flex-col gap-3">
            <SmallHeading as="h3">
              {t('workspaceSettings.connectLinks.details.timeline')}
            </SmallHeading>
            {/* Each step a dot in the colour of the status it led to, on a
                line down to the next, with its time under it (board 8B). */}
            <ol className="flex flex-col">
              {timeline(data.events).map((event, i, all) => {
                const label =
                  event.type === 'created_emailed'
                    ? t('workspaceSettings.connectLinks.event.createdEmailed')
                    : eventLabel(t, event, invite, platform)
                if (!label) return null
                return (
                  <li key={event.id} className="flex gap-3 text-sm">
                    <span className="flex flex-col items-center pt-1.5">
                      <StatusDot tone={eventTone(event.type)} />
                      {i < all.length - 1 && (
                        <span className="mt-1 w-px flex-1 bg-border" />
                      )}
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col pb-3">
                      <span>{label}</span>
                      <span className="text-xs text-tertiary-foreground">
                        {when(event.createdAt)}
                      </span>
                    </span>
                  </li>
                )
              })}
            </ol>
          </section>

          <div className="flex gap-2">
            {invite.status === 'connected' && account ? (
              <Button
                type="button"
                variant="defaultInverted"
                onClick={() => {
                  onClose()
                  onViewAccount(account.id, invite.platform)
                }}
              >
                {t('workspaceSettings.connectLinks.row.viewAccount')}
              </Button>
            ) : isUsable(invite.status) ? (
              <Button
                type="button"
                variant="defaultInverted"
                loading={copy.isPending}
                onClick={() =>
                  copy.mutate(invite.id, {
                    onSuccess: () => toast.success(t('common.copied')),
                    onError: (err) =>
                      toast.error(copyErrorMessage(t, err, platform)),
                  })
                }
              >
                <CopyIcon />
                <span>{t('workspaceSettings.connectLinks.row.copy')}</span>
              </Button>
            ) : null}
            <Button type="button" variant="ghost" onClick={onClose}>
              {t('common.close')}
            </Button>
          </div>
        </div>
      )}
    </ModalContainer>
  )
}

/** "Bloom Coffee · LinkedIn", or a dash for no account. */
function accountLine(name: string | undefined, platform: string): string {
  return name ? `${name} · ${platform}` : '—'
}

/**
 * The timeline as board 8B reads it: a link emailed as it was made is one
 * step, "Created and emailed", not two lines a second apart.
 */
function timeline(events: ConnectInviteEvent[]): ConnectInviteEvent[] {
  const [first, second, ...rest] = events
  if (
    first?.type === 'created' &&
    second?.type === 'emailed' &&
    Math.abs(Date.parse(second.createdAt) - Date.parse(first.createdAt)) <
      60_000
  ) {
    return [{ ...first, type: 'created_emailed' }, ...rest]
  }
  return events
}

export const ConnectInvitesSection = memo(ConnectInvitesSectionComponent)
