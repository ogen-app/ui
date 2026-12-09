import {
  ZernioError,
  type ConnectLinkResponse,
  type BoardPrivacy,
  type ConnectReturn,
  type PendingConnection,
  type PinterestBoard,
  type PinterestBoards,
  type TelegramAccount,
  type TelegramCode,
  type TelegramCodeState,
  type TelegramConnectInfo,
  type ZernioAccountSettings,
  type ZernioAccountsResponse,
  type ZernioErrorCode,
  type ZernioHealth,
} from '@/types/integrations'
import { scopedFetch } from './base'
import { apiErrorFrom, errorMessage } from './errors'

/** Path, not URL: `scopedFetch` resolves the origin and names the workspace. */
const BASE = '/api/integrations/zernio'

export async function getZernioHealth(): Promise<ZernioHealth> {
  const res = await scopedFetch(`${BASE}/health`)
  if (!res.ok) {
    throw new Error(await errorMessage(res, 'Unable to fetch Zernio health'))
  }
  return (await res.json()) as ZernioHealth
}

export async function listZernioAccounts(): Promise<ZernioAccountsResponse> {
  const res = await scopedFetch(`${BASE}/accounts`)
  if (!res.ok) {
    throw await zernioError(res, 'Unable to fetch Zernio accounts')
  }
  return (await res.json()) as ZernioAccountsResponse
}

/**
 * A link to the platform's consent screen. `returnTo` is where the browser
 * comes back to afterwards: Settings by default, or setup after signup — a
 * fixed list on the server, so it can't be used as an open redirect.
 */
export async function createConnectLink(
  platform: string,
  returnTo?: ConnectReturn,
): Promise<ConnectLinkResponse> {
  const res = await scopedFetch(`${BASE}/connect-links`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(returnTo ? { platform, returnTo } : { platform }),
  })
  // The plan's `connected_accounts` cap (CON-324): an `EntitlementError`, so
  // the modal can answer it with the upgrade callout instead of prose.
  if (res.status === 402) {
    throw await apiErrorFrom(res, 'Unable to create connect link')
  }
  if (!res.ok) {
    throw await zernioError(res, 'Unable to create connect link')
  }
  return (await res.json()) as ConnectLinkResponse
}

/**
 * The targets awaiting a choice on a pending connect (CON-217).
 *
 * Reached only by following the backend's redirect after an OAuth that turned
 * out to have more than one publishable destination. A 404 covers every way
 * this can be over — expired, already used, someone else's — and is the normal
 * end of an abandoned connect, not an exceptional failure.
 */
export async function getPendingConnection(
  id: string,
): Promise<PendingConnection> {
  const res = await scopedFetch(
    `${BASE}/connect/pending/${encodeURIComponent(id)}`,
  )
  if (!res.ok) {
    throw await zernioError(res, 'Unable to load the pending connection')
  }
  return (await res.json()) as PendingConnection
}

/**
 * Finalizes a pending connect by attaching the chosen target (CON-217).
 *
 * The account itself doesn't come back in the response: the server hands the
 * selection to Zernio and nudges its sync worker, and the account appears in
 * the platform list a few seconds later. Callers wait for that rather than for
 * this promise.
 */
export async function selectPendingTarget(
  id: string,
  targetId: string,
): Promise<void> {
  const res = await scopedFetch(
    `${BASE}/connect/pending/${encodeURIComponent(id)}/select`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ targetId }),
    },
  )
  if (!res.ok) {
    throw await zernioError(res, 'Unable to finish connecting the account')
  }
}

/**
 * Disconnects one social account (CON-133): removed upstream on Zernio, then
 * soft-deleted locally so the next sync doesn't revive it.
 *
 * Scoped to a single account, not a platform — a workspace can hold several
 * accounts per platform (CON-150) and the endpoint takes an account id.
 *
 * Without `force` the server refuses with 409 when scheduled posts still
 * publish as this account, and says how many. That count is the only way the
 * UI can know it, so the confirm dialog is deliberately a two-step: try, then
 * show what would break and offer to force.
 */
export async function disconnectZernioAccount(
  id: string,
  force = false,
): Promise<void> {
  const query = force ? '?force=true' : ''
  const res = await scopedFetch(
    `${BASE}/accounts/${encodeURIComponent(id)}${query}`,
    {
      method: 'DELETE',
    },
  )
  if (!res.ok) {
    throw await zernioError(res, 'Unable to disconnect the account')
  }
}

/**
 * The bot a workspace makes an admin of its Telegram channel or group
 * (CON-589), without the @ — the server's, never hard-coded here.
 */
export async function getTelegramConnectInfo(): Promise<TelegramConnectInfo> {
  const res = await scopedFetch(`${BASE}/connect/telegram`)
  if (!res.ok) {
    throw await zernioError(res, 'Unable to load the Telegram connect details')
  }
  return (await res.json()) as TelegramConnectInfo
}

/**
 * Connects a chat the bot is already an admin of, by `@username`, `username`,
 * `t.me/username` or a numeric id. 422 `telegram_bot_not_admin` when the bot
 * can't reach it; 402 when the plan's account cap is spent.
 */
export async function connectTelegramChat(
  chat: string,
): Promise<TelegramAccount> {
  const res = await scopedFetch(`${BASE}/connect/telegram`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat }),
  })
  if (res.status === 402) {
    throw await apiErrorFrom(res, 'Unable to connect the chat')
  }
  if (!res.ok) {
    throw await zernioError(res, 'Unable to connect the chat')
  }
  return ((await res.json()) as { account: TelegramAccount }).account
}

/** Mints a one-time code the user sends to the bot from Telegram. */
export async function startTelegramCode(): Promise<TelegramCode> {
  const res = await scopedFetch(`${BASE}/connect/telegram/code`, {
    method: 'POST',
  })
  if (res.status === 402) {
    throw await apiErrorFrom(res, 'Unable to start the Telegram connect')
  }
  if (!res.ok) {
    throw await zernioError(res, 'Unable to start the Telegram connect')
  }
  return (await res.json()) as TelegramCode
}

/**
 * Whether the bot has had the code yet. The server asks Zernio at most every
 * three seconds whatever the polling rate. 410 `telegram_code_expired` once
 * the code's 15 minutes are up.
 */
export async function getTelegramCodeState(
  id: string,
): Promise<TelegramCodeState> {
  const res = await scopedFetch(
    `${BASE}/connect/telegram/code/${encodeURIComponent(id)}`,
  )
  if (!res.ok) {
    throw await zernioError(res, 'Unable to check the Telegram code')
  }
  return (await res.json()) as TelegramCodeState
}

/**
 * A Pinterest account's boards (CON-590), most recently used first. Ogen's
 * copy, refreshed from Zernio when it is a quarter of an hour old — or now,
 * with `refresh`. 409 `reconnect_required` when Zernio can't use the token.
 */
export async function listPinterestBoards(
  accountId: string,
  refresh = false,
): Promise<PinterestBoards> {
  const res = await scopedFetch(
    `${BASE}/accounts/${encodeURIComponent(accountId)}/boards${refresh ? '?refresh=true' : ''}`,
  )
  if (!res.ok) {
    throw await zernioError(res, 'Unable to load the boards')
  }
  return (await res.json()) as PinterestBoards
}

/** Makes a board on the account. 409 `board_name_taken` for a name it has. */
export async function createPinterestBoard(
  accountId: string,
  board: { name: string; description?: string; privacy: BoardPrivacy },
): Promise<PinterestBoard> {
  const res = await scopedFetch(
    `${BASE}/accounts/${encodeURIComponent(accountId)}/boards`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(board),
    },
  )
  if (!res.ok) {
    throw await zernioError(res, 'Unable to create the board')
  }
  return (await res.json()) as PinterestBoard
}

/** Makes a board the one the account's pins go to when none is named. */
export async function setDefaultPinterestBoard(
  accountId: string,
  boardId: string,
): Promise<PinterestBoard> {
  const res = await scopedFetch(
    `${BASE}/accounts/${encodeURIComponent(accountId)}/boards/default`,
    {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ boardId }),
    },
  )
  if (!res.ok) {
    throw await zernioError(res, 'Unable to set the default board')
  }
  return (await res.json()) as PinterestBoard
}

/** Writes an account's own options; a field left out keeps its value. */
export async function updateZernioAccountSettings(
  accountId: string,
  settings: Partial<ZernioAccountSettings>,
): Promise<ZernioAccountSettings> {
  const res = await scopedFetch(
    `${BASE}/accounts/${encodeURIComponent(accountId)}/settings`,
    {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(settings),
    },
  )
  if (!res.ok) {
    throw await zernioError(res, 'Unable to save the account settings')
  }
  return (await res.json()) as ZernioAccountSettings
}

export async function triggerZernioSync(): Promise<void> {
  const res = await scopedFetch(`${BASE}/sync`, { method: 'POST' })
  if (!res.ok && res.status !== 202) {
    throw await zernioError(res, 'Unable to trigger sync')
  }
}

const KNOWN_CODES: ReadonlySet<ZernioErrorCode> = new Set<ZernioErrorCode>([
  'integration_disabled',
  'integration_degraded',
  'rate_limited',
  'invalid_platform',
  'account_not_found',
  'account_has_scheduled_posts',
  'connection_not_found',
  'invalid_target',
  'telegram_bot_not_admin',
  'telegram_code_expired',
  'invalid_chat',
  'connect_mode_unsupported',
  'board_name_taken',
  'board_not_found',
  'reconnect_required',
  'not_pinterest',
])

/**
 * The disconnect guard's 409 carries a count next to the code. Read from a
 * clone so `errorMessage` still owns extracting the message from the original
 * body — a response body can only be consumed once.
 */
async function scheduledPostCount(res: Response): Promise<number | undefined> {
  try {
    const body = (await res.clone().json()) as { scheduledPosts?: unknown }
    return typeof body.scheduledPosts === 'number'
      ? body.scheduledPosts
      : undefined
  } catch {
    return undefined
  }
}

async function zernioError(
  res: Response,
  fallback: string,
): Promise<ZernioError> {
  const scheduledPosts = await scheduledPostCount(res)
  const msg = await errorMessage(res, fallback)
  const code: ZernioErrorCode = KNOWN_CODES.has(msg as ZernioErrorCode)
    ? (msg as ZernioErrorCode)
    : 'unknown'
  let retryAfterSeconds: number | undefined
  const retryAfter = res.headers.get('Retry-After')
  if (retryAfter) {
    const n = parseInt(retryAfter, 10)
    if (Number.isFinite(n) && n > 0) retryAfterSeconds = n
  }
  return new ZernioError(code, res.status, msg, {
    retryAfterSeconds,
    scheduledPosts,
  })
}
