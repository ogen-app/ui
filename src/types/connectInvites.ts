import type { ConnectTarget } from '@/types/integrations'

/**
 * Connect links (CON-616): a workspace owner sends a link, and whoever owns a
 * social account opens it without an Ogen login to connect that account — or
 * to renew one the workspace already has. The wire shapes of the CON-621 API,
 * camelCase as it sends them.
 */

/**
 * Where a link stands. `expired` is never stored — the server derives it from
 * `expiresAt` for a link that hasn't closed — and `failed` is not terminal:
 * the link can be tried again until it expires.
 */
export type ConnectInviteStatus =
  'pending' | 'opened' | 'connected' | 'failed' | 'revoked' | 'expired'

/** A new account, or one the workspace already has, renewed in place. */
export type ConnectInviteKind = 'connect' | 'reconnect'

export type ConnectInviteAccount = {
  id: string
  name: string
  username?: string
  avatarUrl: string
}

export type ConnectInvite = {
  id: string
  /** Zernio's platform id — `linkedin`, `facebook`. */
  platform: string
  kind: ConnectInviteKind
  /** The account a reconnect link renews; null for a new connect, or when it is gone. */
  reconnectAccount: ConnectInviteAccount | null
  recipientName: string
  recipientEmail: string
  note: string
  status: ConnectInviteStatus
  /** The last failed sign-in's code; empty until one fails. */
  lastErrorCode: string
  emailStatus: '' | 'sent' | 'bounced'
  createdBy: { id: string; name: string }
  createdAt: string
  expiresAt: string
  openedAt: string | null
  usedAt: string | null
  /** The account the link connected; null until it connects. */
  account: ConnectInviteAccount | null
}

export type ConnectInviteEventType =
  | 'created'
  | 'emailed'
  | 'email_bounced'
  | 'opened'
  | 'sign_in_started'
  | 'failed'
  | 'connected'
  | 'revoked'
  | 'extended'
  | 'already_connected'

/** One line of a link's timeline, oldest first. */
export type ConnectInviteEvent = {
  id: string
  /** Open on purpose: a type this build predates is drawn without words. */
  type: ConnectInviteEventType | (string & {})
  /** A failure's code. */
  code?: string
  data?: Record<string, unknown>
  createdAt: string
}

export type ConnectInviteDetail = {
  invite: ConnectInvite
  events: ConnectInviteEvent[]
}

/** How long a new link works, in days — the only lifetimes the server takes. */
export const CONNECT_INVITE_LIFETIMES = [1, 7, 14, 30] as const
export type ConnectInviteLifetime = (typeof CONNECT_INVITE_LIFETIMES)[number]
export const DEFAULT_CONNECT_INVITE_LIFETIME: ConnectInviteLifetime = 7

/** The longest note a link carries, in characters (the server's limit). */
export const CONNECT_INVITE_NOTE_MAX = 500

export type CreateConnectInvite = {
  platform: string
  /** Renew this account instead of adding a new one. */
  reconnectAccountId?: string
  recipientName?: string
  /** Ogen emails the link to this address. */
  recipientEmail?: string
  note?: string
  expiresInDays: ConnectInviteLifetime
  /**
   * The `inviteId` a 409 `pending_invite_exists` named: revoke that link, if
   * it is still the recipient's usable one. Another link in its place answers
   * 409 again naming that one; none any more revokes nothing (CON-630).
   */
  replaceInviteId?: string
}

export type CreatedConnectInvite = {
  invite: ConnectInvite
  /** The link itself, absolute: `https://app…/connect/<token>`. */
  url: string
}

/** Whether a link can still be opened — copied, resent, extended. */
export function isUsable(status: ConnectInviteStatus): boolean {
  return status === 'pending' || status === 'opened' || status === 'failed'
}

// --- the recipient's side, without a login ---------------------------------

/** What the link's page shows about who sent it, from `GET /api/public/connect-invites/:token`. */
export type PublicConnectInvite = {
  workspaceName: string
  senderName: string
  platform: string
  kind: ConnectInviteKind
  /** The first word of the name the sender gave; empty when they gave none. */
  recipientFirstName: string
  note: string
  expiresAt: string
  /** The account a reconnect link renews, and the posts waiting on it. */
  reconnectAccount?: {
    name: string
    avatarUrl: string
    waitingPosts: number
  }
}

/** A page the sign-in reached, marked when the workspace has it already. */
export type PublicConnectTarget = ConnectTarget & { alreadyConnected: boolean }

export type PublicPendingConnection = {
  platform: string
  options: PublicConnectTarget[]
  /** Who signed in to the platform; null when the platform didn't say. */
  signedInAs: { name: string; username?: string } | null
}

/** How the link's latest sign-in ended — read by the done page for 15 minutes. */
export type PublicConnectResult = {
  status: 'connected' | 'already_connected'
  workspaceName: string
  platform: string
  /** The account the link connected, or the pages already in the workspace. */
  accounts: { name: string; username?: string; avatarUrl: string }[]
}
