import type {
  PublicConnectInvite,
  PublicConnectResult,
  PublicPendingConnection,
} from '@/types/connectInvites'
import { apiUrl } from './base'
import { ApiError, apiErrorFrom } from './errors'

/**
 * A connect link's own pages (CON-616), used by whoever owns the social
 * account — with no Ogen login. The token in the path is the only credential.
 *
 * **Not `apiJson`.** That path is for in-app requests: a 401 there means the
 * session died and sends the tab to log in, a 402 `billing_required` sends it
 * to `/plans`, a 403 sets off the stale-workspace check. None of those means
 * anything to someone holding a link — they may never have had a session —
 * and a stray one must not take them off the page. These routes are under
 * `/api/public/`, so they never carry `X-Workspace-Id` either.
 *
 * Every link that can't be used — unknown, expired, revoked, already used, or
 * a workspace that isn't active — answers the same 410, by design, and the
 * pages say the same thing back (`isLinkUnavailable`).
 */
const path = (token: string, rest = '') =>
  `/api/public/connect-invites/${encodeURIComponent(token)}${rest}`

async function send<T>(
  url: string,
  fallback: string,
  init: { method?: string; body?: unknown } = {},
): Promise<T> {
  const res = await fetch(apiUrl(url), {
    method: init.method ?? 'GET',
    credentials: 'include',
    ...(init.body !== undefined
      ? {
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(init.body),
        }
      : {}),
  })
  if (!res.ok) throw await apiErrorFrom(res, fallback)
  if (res.status === 204) return undefined as T
  return (await res.json()) as T
}

/** Who sent the link, from which workspace, and for which platform. */
export function previewConnectInvite(
  token: string,
): Promise<PublicConnectInvite> {
  return send(path(token), 'Unable to open the link')
}

/**
 * Marks the link opened. The page calls it once it has rendered — never the
 * preview read, which chat apps fetch to draw a link's card.
 */
export function markConnectInviteOpened(token: string): Promise<void> {
  return send(path(token, '/opened'), 'Unable to open the link', {
    method: 'POST',
  })
}

/**
 * A fresh sign-in link for the platform; the browser goes there next. 402
 * `limit_reached` when the workspace has no room for another account, 409
 * `sign_in_busy` when another step held the link too long.
 */
export async function startConnectInvite(token: string): Promise<string> {
  const res = await send<{ connectUrl: string }>(
    path(token, '/start'),
    'Unable to start signing in',
    { method: 'POST' },
  )
  return res.connectUrl
}

/** The pages a sign-in reached, for the link's picker. */
export function getPublicPending(
  token: string,
  sessionId: string,
): Promise<PublicPendingConnection> {
  return send(
    path(token, `/pending/${encodeURIComponent(sessionId)}`),
    'Unable to load the pages to choose from',
  )
}

/** Connects the page picked; answers where to go — the link's done page. */
export async function selectPublicPending(
  token: string,
  sessionId: string,
  targetId: string,
): Promise<string> {
  const res = await send<{ redirectTo: string }>(
    path(token, `/pending/${encodeURIComponent(sessionId)}/select`),
    'Unable to connect the page',
    { method: 'POST', body: { targetId } },
  )
  return res.redirectTo
}

/** How the latest sign-in ended, for 15 minutes after it did. */
export function getConnectInviteResult(
  token: string,
): Promise<PublicConnectResult> {
  return send(path(token, '/result'), 'Unable to load the result')
}

/** The one answer every unusable link gets. */
export function isLinkUnavailable(err: unknown): boolean {
  return err instanceof ApiError && err.status === 410
}

/** The code a refusal carries — `limit_reached`, `sign_in_busy`, `degraded`. */
export function publicConnectCode(err: unknown): string | undefined {
  if (!(err instanceof ApiError)) return undefined
  const code = err.body?.error
  return typeof code === 'string' && code ? code : err.code
}
