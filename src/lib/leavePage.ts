let leaving = false

/**
 * Loads another page because this one can't go on: the session ended, or the
 * workspace on screen is gone. Nothing typed here could be saved any more, so
 * the browser's "leave site?" question over unsaved settings is not asked —
 * staying would leave the user on a page where every request is refused.
 *
 * A way out the user picks themselves, such as a checkout or an account to
 * connect, is an ordinary `location.assign` and does ask.
 */
export function leavePage(to: string): void {
  leaving = true
  window.location.assign(to)
}

export function isLeavingPage(): boolean {
  return leaving
}
