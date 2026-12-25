import type {
  ConnectInvite,
  ConnectInviteDetail,
  CreateConnectInvite,
  CreatedConnectInvite,
} from '@/types/connectInvites'
import { ApiError } from './errors'
import { apiJson, apiVoid } from './http'

/**
 * A workspace owner's connect links (CON-616, CON-621) — every route here is
 * owner-only, and a member gets 403. The recipient's side, which needs no
 * login, is `publicConnect.ts`.
 *
 * The refusals are codes rather than prose (`pending_invite_exists`,
 * `link_closed`), so callers word them through `connectInviteCode`.
 */
const BASE = '/api/integrations/zernio/connect-invites'

const path = (id: string, rest = '') =>
  `${BASE}/${encodeURIComponent(id)}${rest}`

/**
 * Makes a link. 402 when a new connect would pass the plan's account cap (an
 * `EntitlementError`); 409 `pending_invite_exists` with the recipient's usable
 * link in `inviteId`, unless `replace` is set.
 */
export function createConnectInvite(
  body: CreateConnectInvite,
): Promise<CreatedConnectInvite> {
  return apiJson<CreatedConnectInvite>(BASE, 'Unable to create the link', {
    method: 'POST',
    body,
  })
}

/**
 * The workspace's links, newest first. Without `all` the server leaves out
 * dismissed links and those closed more than 30 days ago.
 */
export async function listConnectInvites(
  all = false,
): Promise<ConnectInvite[]> {
  const res = await apiJson<{ items: ConnectInvite[] }>(
    all ? `${BASE}?include=all` : BASE,
    'Unable to load the links',
  )
  return res.items
}

/** One link and its timeline, oldest event first. */
export async function getConnectInvite(
  id: string,
): Promise<ConnectInviteDetail> {
  const res = await apiJson<ConnectInviteDetail>(
    path(id),
    'Unable to load the link',
  )
  return { invite: res.invite, events: res.events ?? [] }
}

/** The link's URL again, to copy. 410 once it has connected or was revoked. */
export async function getConnectInviteLink(id: string): Promise<string> {
  const res = await apiJson<{ url: string }>(
    path(id, '/link'),
    'Unable to copy the link',
  )
  return res.url
}

/** Emails a usable link to its recipient again. 409 `no_email` without an address. */
export function resendConnectInvite(id: string): Promise<void> {
  return apiVoid(path(id, '/resend'), 'Unable to send the link again', {
    method: 'POST',
  })
}

/** Moves the expiry `days` later — never past 30 days from now. */
export async function extendConnectInvite(
  id: string,
  days = 7,
): Promise<ConnectInvite> {
  const res = await apiJson<{ invite: ConnectInvite }>(
    path(id, '/extend'),
    'Unable to extend the link',
    { method: 'POST', body: { days } },
  )
  return res.invite
}

/** The link stops working. One that connected can't be revoked (409 `link_closed`). */
export async function revokeConnectInvite(id: string): Promise<ConnectInvite> {
  const res = await apiJson<{ invite: ConnectInvite }>(
    path(id, '/revoke'),
    'Unable to revoke the link',
    { method: 'POST' },
  )
  return res.invite
}

/** Hides an expired or revoked link from the default list. */
export function dismissConnectInvite(id: string): Promise<void> {
  return apiVoid(path(id), 'Unable to remove the link', { method: 'DELETE' })
}

/**
 * The code a refusal carries. These routes answer `{error: "<code>"}`, which
 * `ApiError` keeps in `body` rather than `code` (that field is for bodies that
 * name a `code`), so it is read from there.
 */
export function connectInviteCode(err: unknown): string | undefined {
  if (!(err instanceof ApiError)) return undefined
  const code = err.body?.error
  return typeof code === 'string' && code ? code : err.code
}

/** The recipient's usable link a 409 `pending_invite_exists` names. */
export function pendingInviteId(err: unknown): string | undefined {
  if (connectInviteCode(err) !== 'pending_invite_exists') return undefined
  const id = (err as ApiError).body?.inviteId
  return typeof id === 'string' && id ? id : undefined
}
