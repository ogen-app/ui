/**
 * The one rule every keyboard shortcut in the app shares (CON-582): which key
 * a keypress is, and when it belongs to the app rather than to whatever the
 * user is already doing.
 *
 * The hard part of a global shortcut is not the binding, it is knowing when to
 * stay out of the way. A key listener on `window` hears every keystroke in the
 * app, including the ones aimed at a textarea, a menu or a dialog — and a
 * shortcut that fires while someone is typing is worse than no shortcut at
 * all. All of that judgement lives here, in `shouldFire`, so a new binding
 * inherits it instead of re-deriving it. Which keys exist is `lib/shortcuts`.
 */

/** One way to press a shortcut: the key, and whether Shift is part of it. */
export type Combo = { key: string; shift?: boolean }

/**
 * What a shortcut allows beyond its bare key. Read per binding, because the
 * exceptions are about particular keys on particular layouts, never about
 * shortcuts in general.
 */
export type KeyRule = {
  /**
   * Alt, or AltGr (which Windows reports as Ctrl + Alt), may be held. German,
   * Nordic and Swiss layouts type `[`, `]` and `?` with it, so the key the
   * layout produced is what counts, whatever made it.
   */
  altGr?: boolean
  /**
   * Shift may or may not be held. `?` is Shift + `/` on most layouts and `/`
   * is Shift + 7 on German ones: Shift is how they arrive, not a second key.
   */
  shiftFree?: boolean
  /**
   * A held key repeats it. Only moving through a list does: every other
   * binding moves to a different document, which at the OS repeat rate is
   * thirty navigations a second.
   */
  repeat?: boolean
  /**
   * The binding belongs to an open dialog, so being inside one is its place
   * rather than a reason to stay quiet. Typing still is.
   */
  dialog?: boolean
}

/**
 * The key a keypress means, as `lib/shortcuts` writes keys: `KeyboardEvent.key`
 * with letters in lower case (Shift is read separately, from the event).
 *
 * On a non-Latin layout — Ukrainian, Russian, Greek — the key is the layout's
 * own letter (`п` for the `g` key), and none of the app's letters would ever
 * arrive. A character outside ASCII falls back to the key's position
 * (`event.code`), which is where a Latin layout has the letter. A Latin layout
 * keeps its own letters, so AZERTY's `a` is still `a`.
 */
export function keyOf(event: KeyboardEvent): string {
  const key = event.key
  if (key.length !== 1) return key
  if (key.charCodeAt(0) > 127) {
    const code = event.code ?? ''
    if (/^Key[A-Z]$/.test(code)) return code.slice(3).toLowerCase()
    if (code === 'BracketLeft') return '['
    if (code === 'BracketRight') return ']'
    if (code === 'Slash') return event.shiftKey ? '?' : '/'
  }
  return key.toLowerCase()
}

/**
 * Elements whose keys are text: whatever is pressed in them is being typed.
 *
 * Both the attribute and the role are listed, because a rich editor is neither
 * a `<textarea>` nor reliably one of the two: the post body is a ProseMirror
 * `div` that happens to carry both, and something else may carry only one.
 * An `<input>` that takes no text — a box, a radio, a button — is not one, so a
 * list's keys keep working after its checkbox was clicked.
 */
const TYPING = [
  'input:not([type=checkbox]):not([type=radio]):not([type=button]):not([type=submit]):not([type=reset])',
  'textarea',
  'select',
  '[contenteditable=""]',
  '[contenteditable="true"]',
  '[role="textbox"]',
].join(',')

/**
 * Somewhere the keypress is already spoken for, beyond typing.
 *
 * The roles are the ones that trap focus or steer with the arrow keys
 * themselves (Radix dialogs, menus, comboboxes, tab strips): their keyboard
 * handling is the reason they work, and a page shortcut firing behind an open
 * modal would act on a screen the user can't even see.
 */
const OWNERS = [
  '[role="dialog"]',
  '[role="alertdialog"]',
  '[role="menu"]',
  '[role="listbox"]',
  '[role="combobox"]',
  '[role="tablist"]',
  '[role="grid"]',
].join(',')

/** Whether the keypress landed where text is being typed. */
export function isTyping(target: EventTarget | null): boolean {
  // Not an element — `window`, `document`, or a detached target. Nothing to
  // ask, so nothing owns it.
  if (!(target instanceof Element)) return false
  return target.closest(TYPING) !== null
}

/**
 * Whether the keypress landed somewhere that owns it already. Matched with
 * `closest`, so being *inside* one counts — a button inside a dialog is the
 * dialog's, not the page's.
 */
export function isTargetBusy(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false
  return isTyping(target) || target.closest(OWNERS) !== null
}

/**
 * Whether a keypress fires a binding pressed as `combo`, whose rule is `rule`.
 * The key itself is matched by the caller (`keyOf`); this is everything else.
 *
 * - Someone nearer the target has handled it (`defaultPrevented`): their claim
 *   is the specific one, so it wins.
 * - Mid-IME-composition keys move the candidate selection.
 * - **⌘ / Meta never**, and **Ctrl alone never**: those are the browser's, the
 *   OS's and the editor's (⌘B is bold). Ogen binds no ⌘ or Ctrl shortcut.
 * - Alt only where the rule allows AltGr; Shift exactly as the combo says,
 *   unless the rule makes it free.
 * - `singleKeys` off (the Profile's switch, WCAG 2.1.4) silences every binding
 *   that is one printable key; arrows, Enter, Esc, Home and End stay.
 */
export function shouldFire(
  event: KeyboardEvent,
  combo: Combo,
  rule: KeyRule = {},
  singleKeys = true,
): boolean {
  if (event.defaultPrevented || event.isComposing) return false
  if (event.repeat && !rule.repeat) return false
  if (event.metaKey) return false
  if (event.ctrlKey && !(event.altKey && rule.altGr)) return false
  if (event.altKey && !rule.altGr) return false
  if (!rule.shiftFree && event.shiftKey !== !!combo.shift) return false
  if (!singleKeys && combo.key.length === 1) return false
  return rule.dialog ? !isTyping(event.target) : !isTargetBusy(event.target)
}
