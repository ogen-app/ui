/**
 * Sentry browser error monitoring + tracing (CON-304, the UI half of CON-302).
 *
 * The browser is the head of the end-to-end trace: a page load or navigation
 * opens a transaction, every `fetch`/XHR to the API becomes a child span, and
 * `sentry-trace`/`baggage` are propagated so the server trace continues this
 * one. Errors anywhere attach to the active trace.
 *
 * Locked decisions this module obeys (see CON-302):
 *  - D2  SaaS Sentry — configuration is env only, nothing to self-host.
 *  - D3  Conservative capture — no session replay (the integration is simply
 *        never added), request bodies and query strings are scrubbed, and only
 *        stable ids (user, tenant) leave the browser.
 *  - D4  Fail-open — with no `SENTRY_DSN` the SDK is never initialised
 *        and the app behaves exactly as it did before this feature existed.
 *        This is env-gated, not a feature flag: a flag means "not built yet",
 *        whereas telemetry is built and toggled by whether a DSN is configured,
 *        mirroring the server's `ANALYTICS_DSN` fail-open pattern.
 *
 * The DSN, environment and sample rate are the container's, read at page load
 * (`config/runtimeConfig.ts`), so one image reports as `development` on dev and
 * `production` on prod. The release is compiled in: one image is one release.
 */
import * as Sentry from '@sentry/react'
import type { AnyRouter } from '@tanstack/react-router'

import { runtimeConfig } from '@/config/runtimeConfig'
import { ApiError, ServerUnavailableError } from '@/services/api/errors'
import { useAuthStore } from '@/stores/authStore'
import type { User } from '@/types/user'

const DSN = runtimeConfig.sentryDsn

/**
 * `@sentry/react` v10 does not re-export `TransactionEvent`, so derive it from
 * the SDK's own `beforeSendTransaction` option type rather than naming it.
 */
type TransactionEvent = Parameters<
  NonNullable<
    NonNullable<Parameters<typeof Sentry.init>[0]>['beforeSendTransaction']
  >
>[0]

/** Whether a DSN is configured — the single fail-open gate (D4). */
export function isTelemetryEnabled(): boolean {
  return DSN.length > 0
}

/**
 * Which outbound requests get `sentry-trace`/`baggage` attached. Deliberately
 * narrow: the API only, never a third party. The default same-origin deploy
 * addresses the API at the relative `/api/*`; a decoupled deploy sets
 * `VITE_API_URL` to an absolute origin (`base.ts`). Everything else — most
 * importantly the cross-origin Sanity reads behind the help centre — must never
 * receive our trace headers or any credentials.
 */
function tracePropagationTargets(): (string | RegExp)[] {
  const targets: (string | RegExp)[] = [/^\/api\//]
  const apiOrigin = (import.meta.env.VITE_API_URL ?? '').replace(/\/+$/, '')
  if (apiOrigin) targets.push(apiOrigin)
  return targets
}

/**
 * Public endpoints whose capability token is a *path* segment rather than a
 * query parameter, so stripping the query string alone would still ship it.
 * The segment after each prefix is replaced with `:token`.
 */
const PATH_TOKEN_PREFIXES = [
  '/api/invitations/accept/',
  '/api/security/login-alerts/',
  '/api/auth/google/pending/',
  '/api/tenant-invites/',
  // A connect link's own API (CON-616); its picker's session id is redacted
  // below too, since it is the other half of that capability.
  '/api/public/connect-invites/',
]

/**
 * A connect link's page (`/connect/<token>`, CON-616) — the token is the first
 * segment of the app's own path, which a prefix match anywhere in the URL
 * would confuse with `/workspace-settings/connect/…` and the API's
 * `/zernio/connect/…`, so it is matched at the path's start.
 */
const CONNECT_PAGE = /^((?:[a-z]+:\/\/[^/]+)?\/connect\/)[^/?#]+/i
const CONNECT_PENDING =
  /(\/api\/public\/connect-invites\/:token\/pending\/)[^/]+/

/**
 * A URL — or a span description such as `GET /api/…` — with its query string
 * dropped and any path-borne token replaced by `:token`.
 */
function redactUrl(url: string): string {
  const q = url.indexOf('?')
  // Normalised before matching: `/%63onnect/<token>` is the same page as
  // `/connect/<token>`, and would otherwise slip past every pattern below.
  let out = decodeUnreserved(q === -1 ? url : url.slice(0, q))
  for (const prefix of PATH_TOKEN_PREFIXES) {
    const at = out.indexOf(prefix)
    if (at === -1) continue
    const start = at + prefix.length
    const end = out.indexOf('/', start)
    out = out.slice(0, start) + ':token' + (end === -1 ? '' : out.slice(end))
  }
  return out
    .replace(CONNECT_PENDING, '$1:session')
    .replace(CONNECT_PAGE, '$1:token')
}

/**
 * A URL with the escapes of unreserved characters decoded — letters, digits
 * and `-._~`, which mean the same escaped or not (RFC 3986 §6.2.2.2) — and
 * every other escape left as it is. Not `decodeURI`: one malformed escape
 * anywhere (`/%63onnect/<token>/%`) makes it throw, and falling back to the
 * raw URL would keep the token. This can't throw, and it never turns `%2F`
 * into a separator, so the path's segments stay where they were.
 */
function decodeUnreserved(url: string): string {
  return url.replace(/%([0-9A-Fa-f]{2})/g, (escape, hex: string) => {
    const char = String.fromCharCode(parseInt(hex, 16))
    return /[A-Za-z0-9\-._~]/.test(char) ? char : escape
  })
}

/**
 * Span attributes the fetch/XHR instrumentation and the router integration
 * fill with a URL or a path.
 */
const SPAN_URL_KEYS = ['url', 'http.url', 'url.full', 'url.path'] as const

/**
 * Where the SDK files a route's params — under all three, each one per param
 * (`@sentry/core`'s `URL_PATH_PARAMS_KEY_BASE`, `URL_PATH_PARAMETER_KEY_BASE`
 * and `PARAMS_KEY_BASE`). On a connect link's page, `token` is one of them.
 */
const ROUTE_PARAM_PREFIXES = [
  'url.path.params.',
  'url.path.parameter.',
  'params.',
] as const

/**
 * Scrubs one span's attributes: its URLs redacted, its query dropped, and the
 * route's params removed — on a connect link's page those are the token,
 * which the route template alone doesn't carry.
 */
function redactSpanData(data: Record<string, unknown> | undefined): void {
  if (!data) return
  for (const key of SPAN_URL_KEYS) {
    const value = data[key]
    if (typeof value === 'string') data[key] = redactUrl(value)
  }
  delete data['http.query']
  for (const key of Object.keys(data)) {
    if (ROUTE_PARAM_PREFIXES.some((prefix) => key.startsWith(prefix))) {
      delete data[key]
    }
  }
}

/**
 * Removes anything that could carry a token or PII from an event in place:
 * query strings and path-borne tokens (the emailed links carry one or the
 * other), request bodies, and cookies — across the request, the breadcrumbs
 * and a transaction's spans. The route template, status and stable ids are
 * what remain — enough to group and correlate, nothing to leak (D3).
 *
 * Exported for its unit test; not called directly outside this module.
 */
export function redactEvent(event: Sentry.Event): void {
  if (event.request?.url) {
    event.request.url = redactUrl(event.request.url)
  }
  // A transaction no route matched is named by its raw path — a connect
  // link's with its token in it. A matched one is named by its template
  // (`/connect/$token/`), which is left as it is so grouping doesn't move.
  if (event.transaction && event.transaction_info?.source === 'url') {
    event.transaction = redactUrl(event.transaction)
  }
  for (const crumb of event.breadcrumbs ?? []) {
    for (const key of ['url', 'to', 'from'] as const) {
      const value = crumb.data?.[key]
      if (typeof value === 'string') crumb.data![key] = redactUrl(value)
    }
  }
  for (const span of event.spans ?? []) {
    if (span.description) span.description = redactUrl(span.description)
    redactSpanData(span.data as Record<string, unknown> | undefined)
  }
  // The root span — a transaction's navigation or page load — is serialised
  // into the trace context, not into `spans`.
  redactSpanData(
    event.contexts?.trace?.data as Record<string, unknown> | undefined,
  )
  if (event.request) {
    delete event.request.data
    delete event.request.cookies
  }
}

/**
 * `beforeSend` — scrub, and drop the errors the app already handles.
 *
 * `ServerUnavailableError` is control flow: the root guard catches it and shows
 * the outage page. An `ApiError` below 500 is an expected answer the user has
 * already seen as a toast (a 401 triggers session recovery, a 422 is a
 * validation message). Both are noise here. A 5xx `ApiError` is kept — an
 * unexpected server failure is worth a breadcrumb on the UI side, and the
 * linked trace reaches the server's own capture of it.
 */
export function beforeSend(
  event: Sentry.ErrorEvent,
  hint: Sentry.EventHint,
): Sentry.ErrorEvent | null {
  const error = hint.originalException
  if (error instanceof ServerUnavailableError) return null
  if (error instanceof ApiError && error.status < 500) return null
  redactEvent(event)
  return event
}

/** `beforeSendTransaction` — same URL/body scrubbing, no drop rules. */
export function beforeSendTransaction(
  event: TransactionEvent,
): TransactionEvent {
  redactEvent(event)
  return event
}

/**
 * Attach non-PII identity to every event and keep it in step with the session.
 *
 * The auth store is the one seam: the root guard refreshes it on every page
 * load (`setUser`/`clearUser`) and logout clears it, so a single subscription
 * covers login, logout and cross-tab session expiry without touching any of
 * those call sites. Only the stable id and tenant tag are sent — never email,
 * name or content.
 */
function bindIdentity(): void {
  const apply = (user: User | null): void => {
    Sentry.setUser(user ? { id: user.id } : null)
    Sentry.setTag('tenant_id', user?.tenant?.id)
  }
  apply(useAuthStore.getState().user)
  useAuthStore.subscribe((state) => apply(state.user))
}

/**
 * Initialise telemetry once, at bootstrap, before render. A no-op when no DSN
 * is configured (D4). Takes the router so the browser-tracing integration names
 * transactions by route template rather than raw URL — which is both more
 * useful and less to scrub.
 */
export function initTelemetry(router: AnyRouter): void {
  if (!isTelemetryEnabled()) return

  Sentry.init({
    dsn: DSN,
    environment: runtimeConfig.sentryEnvironment,
    release: import.meta.env.VITE_APP_RELEASE || undefined,
    // No `replayIntegration` — session replay is off by design (D3).
    integrations: [Sentry.tanstackRouterBrowserTracingIntegration(router)],
    tracesSampleRate: runtimeConfig.sentryTracesSampleRate,
    tracePropagationTargets: tracePropagationTargets(),
    beforeSend,
    beforeSendTransaction,
  })

  bindIdentity()
}
