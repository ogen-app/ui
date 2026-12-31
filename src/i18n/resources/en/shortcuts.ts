/**
 * The keyboard shortcuts sheet (CON-394, CON-582), drawn from `lib/shortcuts`.
 * Each `go` label marks its key's letter with `<k>`, so a language marks
 * whichever letter the key is — and none, where its word has no such letter.
 * `group`, `go` and `action` are the table's labels: a key added there with no
 * label here fails `lib/shortcuts.test.ts`.
 */
export const shortcuts = {
  title: 'Ogen keyboard shortcuts',
  menuItem: 'Keyboard shortcuts',
  goHint: 'Press g, then the letter.',
  thisCampaign: 'this campaign’s',
  onThisPage: 'On this page',
  foot: '<k1>?</k1> or <k2>Esc</k2> to close',
  /** Single-key shortcuts switched off in the Profile (WCAG 2.1.4). */
  singleKeysOff:
    'Single-key shortcuts are off. Turn them back on in your profile.',
  /** A two-key shortcut, as a screen reader says it. */
  sequence: '{{first}}, then {{second}}',
  /** Two ways to press one shortcut, as a screen reader says it. */
  either: '{{first}} or {{second}}',
  /** A key pressed with Shift, as a screen reader says it. */
  withShift: 'Shift {{key}}',
  /** The menu's edge, which toggles it: its title names the key. */
  menuEdge: 'Toggle the menu ({{key}})',
  /** Key caps that are words. Arrows, ↵ and ⇧ are drawn as symbols. */
  key: {
    Escape: 'Esc',
    Home: 'Home',
    End: 'End',
    /** The space bar, which the table writes as `' '`. */
    Space: 'Space',
  },
  group: {
    go: 'Go to',
    lists: 'Lists',
    panels: 'Panels',
    step: 'Step',
    filter: 'Filter',
    adaptations: 'Original and adaptations',
  },
  go: {
    inbox: 'Inbox',
    overview: 'Overview',
    ideas: '<k>I</k>deas',
    assets: '<k>A</k>ssets',
    campaigns: '<k>C</k>ampaigns',
    analytics: 'A<k>n</k>alytics',
    activity: 'Activit<k>y</k>',
    workspaceSettings: 'Workspace <k>s</k>ettings',
    settings: '<k>S</k>ettings',
    strategy: 'S<k>t</k>rategy',
    posts: '<k>P</k>osts',
    calendar: 'Calenda<k>r</k>',
  },
  action: {
    toggleMenu: 'Toggle the menu',
    toggleRight: 'Toggle the right panel',
    openAssistant: 'Open the assistant',
    openSheet: 'Show these shortcuts',
    sendFeedback: 'Send feedback',
    step: 'Previous or next period, or post',
    filterDetail: 'Add a filter detail',
    next: 'Next row',
    previous: 'Previous row',
    toggle: 'Select the row',
    range: 'Select up to the row',
    extend: 'Select as you move',
    open: 'Open the row',
    clear: 'Clear the selection',
    ends: 'First or last row',
    peek: 'Peek at the original and its adaptations',
    adaptationStep: 'Next or previous post of the same message',
    foldRow: 'Open or close a row’s adaptations',
    adapt: 'Adapt to other platforms',
    peekMove: 'Move through the peek',
    peekClose: 'Close the peek',
  },
}
