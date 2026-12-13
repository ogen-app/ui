import type { FeedbackContext } from '@/services/api/feedback'
import { campaignIdOf } from './shortcuts'

/**
 * What a piece of feedback carries besides the tester's own words (CON-602):
 * where they were and what they were running, never what was on the screen.
 *
 * The rule the tests hold this file to: **references and environment only**.
 * The route's path (no query string, which can hold a search the user typed),
 * the screen's name, a campaign or post *id*, the build, the window's size,
 * the language and time zone, and the app's own recent errors. No field
 * values, no post text, no pixels — the ui has no way to read the screen, and
 * this builder is the only thing that decides what goes. The server adds what
 * it knows (the workspace, the browser, recent actions) on its side.
 */

/** The switches in "What's sent with it"; the rest is always sent. */
export type FeedbackSwitches = {
  /** The post you're on: its id, and the server attaches its state. */
  includePost: boolean
  /** The app's recent errors. */
  includeErrors: boolean
  /** What you did just before, from the server's own activity log. */
  includeRecentActions: boolean
}

export const DEFAULT_SWITCHES: FeedbackSwitches = {
  includePost: true,
  includeErrors: true,
  includeRecentActions: true,
}

/** Where the tester is and what they run — read once, at sending. */
export type ContextSnapshot = {
  pathname: string
  /** The view context's screen name (`lib/viewContext`), when it has one. */
  screen: string | null
  locale: string
  timeZone: string
  viewport: { width: number; height: number }
  uiVersion: string
  traceId?: string
}

/** The post a path is about: `/campaigns/:id/posts/:postId…`. */
export function postIdOf(pathname: string): string | null {
  const match = /\/posts\/([^/]+)/.exec(pathname)
  return match ? decodeURIComponent(match[1]) : null
}

export function buildFeedbackContext(
  snapshot: ContextSnapshot,
  switches: FeedbackSwitches,
  consoleErrors: string[],
): FeedbackContext {
  const postId = postIdOf(snapshot.pathname)
  const context: FeedbackContext = {
    route: snapshot.pathname,
    ui_version: snapshot.uiVersion || undefined,
    viewport: `${snapshot.viewport.width}x${snapshot.viewport.height}`,
    locale: snapshot.locale || undefined,
    tz: snapshot.timeZone || undefined,
    include_post: switches.includePost && postId !== null,
    include_errors: switches.includeErrors,
    include_recent_actions: switches.includeRecentActions,
    // Session replay is off in this app: there is no recording to point at.
    include_replay: false,
  }
  if (snapshot.screen) context.screen = snapshot.screen
  const campaignId = campaignIdOf(snapshot.pathname)
  if (campaignId) context.campaign_id = campaignId
  if (context.include_post && postId) context.post_id = postId
  if (switches.includeErrors && consoleErrors.length > 0) {
    context.console_errors = consoleErrors
  }
  if (snapshot.traceId) context.sentry_trace_id = snapshot.traceId
  return context
}

/** How many errors are kept, and for how long: the last 20 in 5 minutes. */
export const MAX_CONSOLE_ERRORS = 20
export const CONSOLE_ERROR_WINDOW_MS = 5 * 60_000
const MAX_ERROR_CHARS = 500

let buffer: { at: number; text: string }[] = []

/** Notes one error, keeping the newest `MAX_CONSOLE_ERRORS`. */
export function recordConsoleError(text: string, now = Date.now()): void {
  const trimmed = text.trim()
  if (!trimmed) return
  buffer.push({ at: now, text: trimmed.slice(0, MAX_ERROR_CHARS) })
  if (buffer.length > MAX_CONSOLE_ERRORS) {
    buffer = buffer.slice(-MAX_CONSOLE_ERRORS)
  }
}

/** The errors of the last five minutes, oldest first. */
export function recentConsoleErrors(now = Date.now()): string[] {
  return buffer
    .filter((e) => now - e.at <= CONSOLE_ERROR_WINDOW_MS)
    .map((e) => e.text)
}

/** Forgets every kept error: on sign-out, and in tests. */
export function resetConsoleErrors(): void {
  buffer = []
}

let bufferOwner: string | null = null

/**
 * Tells the buffer who is signed in. Errors kept for one account are dropped
 * when another one is set, whichever way it signed in — a login after a
 * session expired never passes the logout teardown.
 */
export function noteSignedIn(userId: string): void {
  if (bufferOwner !== null && bufferOwner !== userId) resetConsoleErrors()
  bufferOwner = userId
}

function describe(value: unknown): string {
  if (value instanceof Error) return `${value.name}: ${value.message}`
  if (typeof value === 'string') return value
  try {
    return JSON.stringify(value) ?? String(value)
  } catch {
    return String(value)
  }
}

let installed = false

/**
 * Starts keeping the app's errors — `console.error`, uncaught errors and
 * unhandled rejections — for the next piece of feedback. Once, at start-up;
 * a second call does nothing. The console still prints them as before.
 */
export function installConsoleErrorBuffer(): void {
  if (installed || typeof window === 'undefined') return
  installed = true
  const original = console.error.bind(console)
  console.error = (...args: unknown[]) => {
    recordConsoleError(args.map(describe).join(' '))
    original(...args)
  }
  window.addEventListener('error', (event) => {
    recordConsoleError(event.error ? describe(event.error) : event.message)
  })
  window.addEventListener('unhandledrejection', (event) => {
    recordConsoleError(describe(event.reason))
  })
}

/**
 * The browser's name for "What's sent", from its user agent. Only shown to
 * the tester: the server reads the user agent itself.
 */
export function browserName(userAgent: string): string | null {
  if (/Edg\//.test(userAgent)) return 'Edge'
  if (/OPR\//.test(userAgent)) return 'Opera'
  if (/Firefox\//.test(userAgent)) return 'Firefox'
  if (/Chrome\//.test(userAgent)) return 'Chrome'
  if (/Safari\//.test(userAgent)) return 'Safari'
  return null
}
