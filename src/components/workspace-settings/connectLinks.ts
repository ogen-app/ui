import type { TFunction } from 'i18next'
import type { StatusTone } from '@/components/ui/status-badge'
import { ApiError, EntitlementError } from '@/services/api/errors'
import { connectInviteCode } from '@/services/api/connectInvites'
import type {
  ConnectInvite,
  ConnectInviteEvent,
  ConnectInviteStatus,
} from '@/types/connectInvites'

/**
 * Words and colours for connect links (CON-616), shared by the Sent links
 * card, the link's details and the connect modal. Pure: each takes `t` first,
 * so nothing here freezes the language it was first called in.
 */

/** A link's status in the badge's vocabulary. */
export const STATUS_TONE: Record<ConnectInviteStatus, StatusTone> = {
  pending: 'neutral',
  opened: 'progress',
  connected: 'positive',
  failed: 'destructive',
  expired: 'warn',
  revoked: 'neutral',
}

export function statusLabel(t: TFunction, status: ConnectInviteStatus): string {
  switch (status) {
    case 'pending':
      return t('workspaceSettings.connectLinks.status.pending')
    case 'opened':
      return t('workspaceSettings.connectLinks.status.opened')
    case 'connected':
      return t('workspaceSettings.connectLinks.status.connected')
    case 'failed':
      return t('workspaceSettings.connectLinks.status.failed')
    case 'expired':
      return t('workspaceSettings.connectLinks.status.expired')
    case 'revoked':
      return t('workspaceSettings.connectLinks.status.revoked')
  }
}

/** Whole days from now until `iso`, negative once it has passed. */
export function daysUntil(iso: string, now = Date.now()): number {
  const ms = Date.parse(iso) - now
  return Number.isNaN(ms) ? 0 : Math.round(ms / 86_400_000)
}

/**
 * Calendar days from `iso` to today, in the viewer's time zone — 0 for
 * anything today, 1 for yesterday however late it was. Not `daysUntil`,
 * which rounds elapsed time and would call last night "today" this morning:
 * this is for saying *when*, that one for saying *how long*.
 */
export function calendarDaysSince(iso: string, now = new Date()): number {
  const then = new Date(iso)
  if (Number.isNaN(then.getTime())) return 0
  // Midnights compared through UTC, so a daylight-saving change in between
  // can't make a day 23 or 25 hours long.
  const day = (d: Date) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())
  return Math.max(0, Math.round((day(now) - day(then)) / 86_400_000))
}

/** The first word of a name — how the boards address a recipient ("when Anna connects"). */
export function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] ?? ''
}

/** Who a link was sent to, as its row names them: a name, an address, or nobody in particular. */
export function recipientLabel(t: TFunction, invite: ConnectInvite): string {
  return (
    invite.recipientName ||
    invite.recipientEmail ||
    t('workspaceSettings.connectLinks.noRecipient')
  )
}

/**
 * Why the last sign-in through a link failed, as a phrase for the owner.
 * The codes are the link pages' own (`?error=`); anything this build doesn't
 * know is the generic line rather than a code.
 */
export function failureReason(
  t: TFunction,
  code: string,
  platform: string,
): string {
  switch (code) {
    case 'permission':
      return t('workspaceSettings.connectLinks.failure.permission', {
        platform,
      })
    case 'no_targets':
      return t('workspaceSettings.connectLinks.failure.noTargets')
    case 'wrong_account':
      return t('workspaceSettings.connectLinks.failure.wrongAccount')
    case 'upstream':
      return t('workspaceSettings.connectLinks.failure.upstream', { platform })
    case 'cancelled':
      return t('workspaceSettings.connectLinks.failure.cancelled')
    case 'limit_reached':
      return t('workspaceSettings.connectLinks.failure.limitReached')
    default:
      return t('workspaceSettings.connectLinks.failure.generic')
  }
}

/** One timeline line in words, or null for a type this build predates. */
export function eventLabel(
  t: TFunction,
  event: ConnectInviteEvent,
  invite: ConnectInvite,
  platform: string,
): string | null {
  switch (event.type) {
    case 'created':
      return t('workspaceSettings.connectLinks.event.created', {
        name:
          invite.createdBy.name || t('workspaceSettings.connectLinks.someone'),
      })
    case 'emailed':
      return invite.recipientEmail
        ? t('workspaceSettings.connectLinks.event.emailedTo', {
            email: invite.recipientEmail,
          })
        : t('workspaceSettings.connectLinks.event.emailed')
    case 'email_bounced':
      return t('workspaceSettings.connectLinks.event.emailBounced')
    case 'opened':
      return t('workspaceSettings.connectLinks.event.opened')
    case 'sign_in_started':
      return t('workspaceSettings.connectLinks.event.signInStarted', {
        platform,
      })
    case 'failed':
      return t('workspaceSettings.connectLinks.event.failed', {
        reason: failureReason(t, event.code ?? '', platform),
      })
    case 'connected':
      return invite.account?.name
        ? t('workspaceSettings.connectLinks.event.connectedAccount', {
            account: invite.account.name,
          })
        : t('workspaceSettings.connectLinks.event.connected')
    case 'revoked':
      return t('workspaceSettings.connectLinks.event.revoked')
    case 'extended':
      return t('workspaceSettings.connectLinks.event.extended')
    case 'already_connected':
      return t('workspaceSettings.connectLinks.event.alreadyConnected')
    default:
      return null
  }
}

/** A timeline dot, in the colour of the status the event moved the link to. */
export function eventTone(type: string): StatusTone {
  switch (type) {
    case 'opened':
    case 'sign_in_started':
      return 'progress'
    case 'failed':
    case 'email_bounced':
      return 'destructive'
    case 'connected':
      return 'positive'
    default:
      return 'neutral'
  }
}

/**
 * A refused create or row action, worded. The form answers the plan's refusal
 * with the upgrade callout and turns `pending_invite_exists` into its own
 * question; these words are for everywhere else — a row's Send again.
 */
export function inviteErrorMessage(
  t: TFunction,
  err: unknown,
  platform: string,
): string {
  if (err instanceof EntitlementError) {
    return t('workspaceSettings.connectLinks.errors.limit')
  }
  switch (connectInviteCode(err)) {
    case 'pending_invite_exists':
      return t('workspaceSettings.connectLinks.errors.pendingExists', {
        platform,
      })
    case 'note_too_long':
      return t('workspaceSettings.connectLinks.errors.noteTooLong')
    case 'account_not_found':
      return t('workspaceSettings.connectLinks.errors.accountGone')
    case 'connect_mode_unsupported':
      return t('workspaceSettings.connectLinks.errors.unsupported', {
        platform,
      })
    case 'integration_disabled':
      return t('integration.disabled')
    case 'no_email':
      return t('workspaceSettings.connectLinks.errors.noEmail')
    case 'link_closed':
    case 'link_unavailable':
      return t('workspaceSettings.connectLinks.errors.closed')
    case 'link_expired':
      return t('workspaceSettings.connectLinks.errors.expired')
    case 'owner role required':
      return t('workspaceSettings.connectLinks.errors.ownersOnly')
  }
  if (
    err &&
    typeof err === 'object' &&
    'status' in err &&
    (err as { status: unknown }).status === 429
  ) {
    return t('integration.rateLimited')
  }
  return t('workspaceSettings.connectLinks.errors.generic')
}

/**
 * Why copying a link failed: the server's refusal (a closed link), or the
 * clipboard's — which is not the link's fault, and says to copy by hand.
 */
export function copyErrorMessage(
  t: TFunction,
  err: unknown,
  platform: string,
): string {
  return err instanceof ApiError
    ? inviteErrorMessage(t, err, platform)
    : t('common.copyFailed')
}
