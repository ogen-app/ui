import { handleUnauthorized } from '@/lib/sessionExpiry'
import { handleForbidden } from '@/lib/staleWorkspace'
import { isActiveWorkspace } from '@/lib/activeWorkspace'
import { handleBillingRequired } from '@/lib/billingGate'
import { apiUrl, workspaceHeader } from './base'
import { BILLING_REQUIRED, EntitlementError, apiErrorFrom } from './errors'

type ApiRequestOptions = {
  method?: string
  /** Serialized as a JSON body; also sets the `Content-Type` header. */
  body?: unknown
  /**
   * Skip the `X-Workspace-Id` header for this one call, making it act in the
   * session's *default* workspace regardless of the tab's pin. For requests
   * whose identity comes from the header-free `GET /api/current_user` — the
   * Profile self-edit — where a scoped call would name a different membership
   * than the id in the path and 403. Not for anything workspace-scoped.
   */
  unscoped?: boolean
  /**
   * Act in this workspace instead of the tab's pin. For the one screen that
   * lets the user choose where a thing is created without moving the tab
   * there — approving a Figma plugin pairing (CON-339), whose token is minted
   * in whichever workspace the request names — and for an upload's follow-up
   * writes, which belong to the workspace it was started in even when the tab
   * has switched since (`uploadStore`). A 403 on such a call says nothing
   * about the tab's own pin, so it never reaches `handleForbidden`.
   */
  workspaceId?: string
}

async function send(
  path: string,
  fallbackError: string,
  options: ApiRequestOptions,
): Promise<Response> {
  // Which workspace this request acts in, when the path is one that acts in a
  // workspace at all — see `workspaceHeader`.
  const scope: Record<string, string> = options.workspaceId
    ? { 'X-Workspace-Id': options.workspaceId }
    : options.unscoped
      ? {}
      : workspaceHeader(path)
  const init: RequestInit = {
    method: options.method ?? 'GET',
    credentials: 'include',
    headers: { ...scope },
  }
  if (options.body !== undefined) {
    init.headers = { ...scope, 'Content-Type': 'application/json' }
    init.body = JSON.stringify(options.body)
  }
  const res = await fetch(apiUrl(path), init)
  if (!res.ok) {
    // Built before the two recovery hooks fire, because it is what tells a
    // feature-gated 403 apart from the other kinds — and because the body can
    // only be read once, so the message and the reason come out together.
    const error = await apiErrorFrom(res, fallbackError)
    // A 401 from an in-app request means the session died under us — recover
    // globally rather than letting each caller render "authentication
    // required" as if it were a problem with what the user just did. The
    // throw still happens so the caller's own error path stays intact while
    // the reload is in flight. See `lib/sessionExpiry.ts`.
    if (res.status === 401) handleUnauthorized()
    // The workspace has no plan (CON-322 §6.4). The root guard normally sends
    // the tab to `/plans` before anything asks; this is the fallback for a tab
    // that was already open when the gate closed, and it goes there once
    // rather than toasting every refused request in the burst. Not for a
    // request that acted in another workspace: its plan says nothing about the
    // one on screen.
    if (
      res.status === 402 &&
      error.code === BILLING_REQUIRED &&
      isActiveWorkspace(options.workspaceId)
    ) {
      handleBillingRequired()
    }
    // A 403 on a request that named a workspace *may* mean this tab is pinned
    // to one it no longer belongs to. `handleForbidden` checks before it acts,
    // because 403 is also the ordinary answer to a member calling an
    // owner-only route. See `lib/staleWorkspace.ts`.
    //
    // A third kind joined those two in CON-295: `feature_not_available`, which
    // is the plan talking and says nothing about the pin. It is excluded here
    // rather than left to be verified and dismissed — the verification is a
    // request, and a tier that hides a feature would set one off on every click
    // of the control it hides.
    if (
      res.status === 403 &&
      'X-Workspace-Id' in scope &&
      !options.workspaceId &&
      !(error instanceof EntitlementError)
    ) {
      handleForbidden()
    }
    throw error
  }
  return res
}

/**
 * Performs a credentialed JSON API request and returns the parsed body as `T`.
 * On a non-OK response it throws an `Error` carrying the backend's message
 * (or `fallbackError` when the body has none).
 */
export async function apiJson<T>(
  path: string,
  fallbackError: string,
  options: ApiRequestOptions = {},
): Promise<T> {
  const res = await send(path, fallbackError, options)
  return (await res.json()) as T
}

/**
 * Performs a credentialed API request that returns no body (e.g. `DELETE`).
 * Throws on a non-OK response, otherwise resolves once the request completes.
 */
export async function apiVoid(
  path: string,
  fallbackError: string,
  options: ApiRequestOptions = {},
): Promise<void> {
  await send(path, fallbackError, options)
}
