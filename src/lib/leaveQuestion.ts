/**
 * "Leave without saving?", for a move that must know before it starts.
 *
 * The settings page asks through the router when the address changes.
 * Switching workspace re-pins the tab and drops its cache first and navigates
 * last, so by then staying is no longer possible.
 */
type Ask = () => Promise<boolean>

let ask: Ask | null = null

/** Set by a page that can hold unsaved edits, while it is on screen. */
export function registerLeaveQuestion(question: Ask): () => void {
  ask = question
  return () => {
    if (ask === question) ask = null
  }
}

/** Whether the page on screen may be left: at once, or once the user agrees. */
export function mayLeavePage(): Promise<boolean> {
  return ask ? ask() : Promise.resolve(true)
}
