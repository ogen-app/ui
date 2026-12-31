# Navigation & page layout

Conventions for the rail, the campaign filter, page headers and layouts, the right sidebar, screen corners, explainers and keyboard shortcuts. Moved out of the root `CLAUDE.md` so it
loads only when needed — read this before changing the code it covers, and
keep it accurate when these rules change.

- **The nav is one menu, and the campaign is a filter over it.** The rail's
  rows never change: Overview, Strategy, Ideas, Assets, Posts, Calendar,
  Analytics, then Activity and Settings at its foot, in that order
  at every scope (`layout/nav/NavPlaces`). The campaign is chosen above the
  page, in `CampaignSwitcher` on the top bar, and changes **where a row leads,
  never which rows there are** — the rail used to be two menus, the
  workspace's and a campaign's, and moving between them rewrote the list under
  the pointer. Where each row goes under each filter is one table,
  `lib/campaignScope` (`placeLink`), and every place is one of two kinds:
  **filtered** (a page for all campaigns and a page for one — Overview,
  Strategy, Ideas, Assets, Posts, Calendar, Analytics, Activity, Settings;
  in a workspace with exactly one campaign Posts goes straight to it, since
  `/posts` would be that campaign's list without ADD POST) and **workspace
  only** (the Inbox). No row asks you to pick a campaign first any more:
  Calendar was the last, until the workspace calendar.
  **Strategy for all campaigns is the Foundation** (`/foundation/*`), and
  both levels hold the same two things, with no headings over them. For all
  campaigns, the hub in the page's column and, in a fixed-width column beside
  it (under it when the page is too narrow), the Campaigns card
  (`strategy/StrategyCampaigns` — each campaign's dates, rate, channels and
  voice: a plan, not a status list; the Overview's cards already report
  progress). The swimlane timeline it replaced is parked.
  One level down, a section with a list (Voices, Audiences, Series) keeps the
  hub's frame (`brand/detail`'s `BrandSectionFrame`): the caret back and the
  section's name in a header that scrolls away, its entries in the main
  column, and beside them, sticky, **About** (what the section is for, and
  "Nothing reads this yet" where that is true). Which campaigns use an entry
  is a line on the entry's own card (`brand/usedBy`, 2026-11-23) — "Chosen by
  …; the default for …", in the hub's order (`lib/campaignOrder`) — not a
  Used by card beside the list, which named every campaign again and stood
  taller than the list. Series cards go without it: a campaign's series are
  its runs, one request per campaign, and the line waits on a series list
  that says where each one runs. Guardrails and Facts are an editor and a
  ledger, not lists, and keep their own shapes.
  For one, the same two columns: what it
  commits to and then the Foundation as it has it in the main one, and its
  phases (`CampaignPhasesCard`) beside it, sticky, where the Campaigns card is
  one level up. The campaign's cards are being brought into the hub's card
  grammar one at a time — a heading, then `LineItem` rows — the phases first.
  The Foundation as it has it (`strategy/FromTheWorkspace`): the voice, audience
  and series it *chooses*, and the guardrails and facts it only *reads*, as
  the hub's own cards opening the workspace's section — they apply to every
  campaign, so an edit belongs where it visibly does. A card about a
  Foundation section leads with that section's hued glyph wherever it is
  (`brand/BrandSectionGlyph`); a campaign's own cards have none. There is no Foundation row and no `g f`;
  `g t` is Strategy at both levels.
  Switching campaign keeps you on the same place (`scopeLink`). The address is
  the filter wherever it has one; on a workspace-only page the last choice is
  kept per tab (`stores/campaignScopeStore`, `sessionStorage` for the reason
  the active workspace is) so the next filtered row comes back filtered — read
  it through `useCampaignScope`, which drops an id that is no longer an active
  campaign here. A module is a new `PlaceId`, a row in `NavPlaces` and its
  links in `campaignScope`; a route the table doesn't know shows no row active.
  A row's figure (Ideas' undecided count, Activity's unread) is the
  workspace's, so it shows only while no campaign is chosen.

- **Posts is a list and the Calendar is a calendar — they are two
  destinations, not three views of one.** The toolbar's switch was WEEK /
  MONTH / LIST, which said the table is a way of looking at a week; it is not,
  it has no range at all. So the segmented control offers the two
  granularities and appears only on the calendar, the list keeps the half of
  the toolbar that is about the posts (how many, and ADD POST), and both
  screens can create one. Moving between them is two rows of the rail. The
  memory still records which of the two you were last on, because the post
  editor's back arrow has to land where you came from
  (`lib/postsPlace`) — `PostsPlace.view` keeps `'list'` for exactly that, and
  `granularity` is what the entry points naming *the calendar* read.

- **Documents are Assets, and Assets is a module rather than a section of
  Foundation.** `/assets` for all campaigns, `/campaigns/:id/assets` for one, one
  `ContentPage` behind both (`campaign === null` is the workspace bank). It was
  `/content-bank`, then Foundation's `sources` section, and the move back out
  is the same observation twice: every other thing in Foundation is written
  once and revisited rarely, and this is a working list somebody has open all
  day. So Foundation's hub has no documents card, `lib/brandSections` has no
  `sources` entry, and the campaign's Foundation row is gone with the
  `InheritedBrand` band it used to carry — a campaign's inherited voice and
  audience are read on Strategy, and the guardrails are read in the workspace's
  Foundation. Assets is **unflagged**, which also stops the bank disappearing
  when `brand-materials` is off.

- **The right rail is the assistant's, with help over it.** It holds the
  assistant, and its state is `settingsStore.assistantOpen`: open on first
  run, closed only by a click, and that choice remembered. Navigating never
  closes it. **Help is the one other layer** (CON-173): opened from the Help
  menu beside Work with Ogen — the screen's help, or What's new (CON-652) —
  it goes on top of whatever the rail was showing and closing it gives that
  back (`settingsStore.helpOpen`, ignored while the `help-center` flag is
  off), and its article follows the page. Ask what
  shows with `selectActivePanel`, never the two flags directly. A screen's
  own panels don't go in the rail — each one put the assistant away to show
  something about the page, and needed the rail to know which screen was under
  it. The post editor's settings, preview, checks, quality, sources, notes and
  history are tabs in the editor's own side column
  (`components/posts/editor/PostSideColumn`, the tab in
  `settingsStore.postTab`), and the asset page has the same column, with one
  tab for now, Overview (`page-primitives/SideColumn`);
  the calendar's settings and unscheduled posts are
  the calendar's own drawer (`CalendarDrawer`, `settingsStore.calendarDrawer`),
  rendered by the two calendar pages beside the column and under the bar over
  the page. Both open alongside the assistant, and each is one choice for
  every post or every calendar. See `docs/technical-decisions.md#panel-memory`.

- **Explanatory copy goes in `<Explainer>`**, which the user can close for
  good (`settingsStore.dismissedNotes`, device-local — display noise doesn't
  belong in the workspace-wide `/api/settings`). The rule that makes it safe:
  an Explainer holds **teaching only** — never a count, warning, validation
  message, or link the user needs while working, because all of it disappears
  for anyone who closes the note. Check the screen still reads correctly with
  the Explainer deleted. See `docs/technical-decisions.md#explainers`.

- **A page header names the place, and the switcher names the scope.** The
  title is the place's name at both levels — "Strategy", never "Spring launch
  Strategy" — because the campaign is already in the bar above. Headers are
  solid, with no gradient. A list or grid keeps its header pinned (its actions
  steer it); a document (`PageHeader`'s `scrollAway`: Strategy, Overview,
  Activity, Settings, Profile) lets it scroll away, and the top bar
  takes over its title after the switcher — "Strategy", which scrolls back
  up (`stores/pageCrumbStore`). Only the title: the bar deliberately does not
  follow which card is being read.
  **The calendar is the one exception:** its heading is the range on screen
  ("November 16 – 22, 2026"), with its controls on the same row
  (`calendar/CalendarHeader`) — the grid already says it is a calendar.

- **A small heading is `SmallHeading`, one look everywhere** (2026-11-23):
  Grotesk 12/16, medium, tertiary grey, in capitals by the class
  (`page-primitives/SmallHeading`; `SMALL_HEADING` for a primitive that takes
  a class, like a menu label). It goes over a group of rows, a section inside
  a card or panel, or a group of choices in a menu; the copy stays sentence
  case. Spacing is the caller's; the size, weight, tracking and colour are
  not. Amber over what wasn't done (`OfferOutcome`) is the one colour
  override. Not small headings, and not drawn with it: an assistant card's
  status word (`ResultBlock`), a table's column heads, tags and marks
  (`BandTag`, a fit or severity tag), and a card's title.

- **There are no centred columns.** The content column is `max-w-content`
  (740px) against the page's left gutter, under the header's title — never
  `mx-auto`. `PageActionBar` spans that column, not the page.
  Full-screen flows outside the app frame (auth, `/plans`, checkout, the
  workspace chooser, the Figma consent) are the exception — and their cards
  are still `ui/card`.

- **A page that is more than one column of cards uses one of two layouts**
  (`page-primitives`), never a hand-rolled grid. Both switch on the page's own
  width (a container query, because the right rail takes its width out of the
  page), share the 16px gap and the 60rem switch, and set
  `--container-content` to 100% inside, so a card's `max-w-content` means its
  column — which is why that token lives in a plain `@theme` block rather than
  the inline one.
  - **`PageColumns` — main content and a side column.** The main column
    stretches; the `aside` keeps a preset width beside it and goes under it,
    full width, when the page is too narrow. Each column spaces its own cards,
    so pass the cards, not a wrapper. `masonry` flows the main column's cards
    into as many columns as fit — only for peer cards with no order (the
    Foundation hub), because masonry reads down each column first.
    `stickyAside` keeps the side column on screen while the main one is read
    — under a `scrollAway` header only, since it pins 16px from the top — and
    one taller than the screen is never cut off or given its own scroll: it
    rides up until its foot shows (`useStickyColumns`, first written for
    the asset page's old two columns). It carries the page's gutters. Strategy at both
    levels: the Campaigns card sticky for all campaigns, the phases for one;
    and a Foundation section, with About.
    Activity, with Needs you sticky beside the day cards: the live
    warnings (`workspaceWarnings`, alert and risk only), never unread
    notifications, which the feed marks read on sight. Workspace Settings,
    with Plan & billing sticky beside the workspace's own cards. A
    campaign's Settings, with the way to Workspace Settings beside its
    cards: with a campaign chosen, the rail's Settings row leads only there.
  - **`PageGrid` — a dashboard.** Cards in rows, each in a `GridCell` asking
    for a named share: `full`, `wide` (⅔), `half`, `narrow` (⅓) of a six-track
    grid from 60rem; from 40rem every share short of `full` is a half, so a
    wide + narrow row becomes two halves before it stacks; under 40rem, one
    column. A card that doesn't fit starts the next row. **Source order is
    reading order at every width**, so write the cards in order of
    importance — the narrow stack follows from it — and never reach for
    `grid-auto-flow: dense` or masonry here, both of which move cards out of
    it. Rows are one height by default (`rows="stretch"`, content at the top);
    `rows="start"` keeps each card's own height and leaves the gap. **A
    dashboard card bounds what it shows** — the next few, the top few with
    "+2 like this", SHOW MORE — and links to the whole list, or one long card
    stretches every card beside it. Its header is `OverviewCard`'s: glyph,
    title, count or status, then one chevron or one action on the right. A
    cell whose card renders nothing is not drawn. No gutters, so it nests in
    a `PageColumns` column. The campaign Overview; Analytics, as what
    happened across the row and the board and the lessons as two halves
    under it.
  - **Neither is "fully fluid"** (cards choosing their own widths and
    wrapping like words): the rows would be whatever the window makes them.
    Wrapping by width is for tiles inside a card (`StatTile`), not for a page.

- **Screen corners have fixed jobs — top is about the object, bottom is about
  the work** (CON-178). Top-left: where you are and how you get back.
  Top-right: **views only** — anything that opens or switches a representation,
  never anything that changes the document. Top-centre (`PageHeader`'s `center`
  slot): passive status, in practice just `SaveStatus`, non-interactive by
  rule. Bottom: the commit, on `PageActionBar` — a white 56px band with a
  rule on top, the height of the rail's account row so the two read as one
  band, its buttons on the left and the main one black (`defaultInverted`),
  the others `outline`. The assistant is not a
  corner of the page: it opens from Work with Ogen at the far end of the top bar
  (`TopBar`), which belongs to the app rather than the page — the floating
  bottom-right trigger is gone. A bar
  belongs to **editor** screens only (asset, brief, settings) — a list has creation, not
  commit, so `ADD CAMPAIGN` stays top-right, and so do the Assets list's ADD
  and the posts list's `ADD POST`. The bar must anchor to the
  *content column*, not the scroller (it would scroll away) and not the
  viewport (it would drift off the column when the right rail opens); pages
  using one leave `PAGE_ACTION_BAR_INSET` at the bottom of their content.
  **The post is the exception.** Its editor is a writing column beside a
  column of tabs (`PostSideColumn`), and its commit sits in its own 48px bar
  over the writing column (`PostBar`), level with the tab strip: ←, the post's
  title (never a bare "Posts", which said nothing) and ‹ n of N › on the left;
  publish timing, status, a bordered ⋮ for the rest, and the one move forward
  last, in the corner, on the right. Not in the bar over the page — that one
  is the app's, and a post's SCHEDULE beside Ask Ogen fought it for the
  corner — and not floating at the foot of the page over a fade. The tabs are
  an icon over a one-word name, and the first is an Overview: the settings,
  then one line from each other tab saying whether it is worth opening — a
  label alone never got Quality or Notes opened. Every settings value starts
  with a 16px mark (logo, picture, icon, or the warning in its place) so the
  column of values reads straight down.

- **A control in the corner says which cards it doesn't reach.** The
  top-right rule above says what *may* sit there, not that every view switch
  must. Analytics' platforms and period are its header's actions
  (`WorkspaceScopeBar`), and that header is pinned rather than scrolling
  away, because it is what the page is steered with. Its campaign is the
  switcher's like everywhere else — `/analytics?campaign_id=` redirects to
  that campaign's Analytics — and one connected platform still shows its
  mark, as a mark rather than a toggle. The period does not
  reach the all-time lessons card; what makes the corner safe anyway is that
  the cards answer back — `ScopeNote` prints one line under the
  heading when the period does *not* reach it. A card silently ignoring a
  control above it is worse than not offering the control. A card's own
  control (the board's basis, the lessons' metric) stays in that card.
  The platforms reach all three reads since CON-289: a repeatable `platform`
  (Zernio slugs, the union), multi-select on screen, and **nothing chosen is
  sent as no parameter**, never as every slug — so a selection that grows to
  cover every connected platform collapses back to empty, and a platform
  connected later is counted in a view that says it is the whole workspace.

- **The app's keys are one listener and one table** (CON-394, CON-582).
  Every shortcut is declared once in `lib/shortcuts.ts` (`SHORTCUTS`): its
  keys, its scope, its group in the cheat sheet, its label key and what it
  allows beyond the bare key. One `keydown` listener in `hooks/useShortcuts`,
  put on `window` by the first registration (so a screen's keys work wherever
  it renders, its tests included), matches every keypress against it; the
  app's own keys are `useShortcuts`, mounted in `_authenticated`; a screen, a
  list or a dialog says what its shortcuts *do* with `useShortcutHandlers`,
  and when two claim a key the open dialog wins over the list, the list over
  its screen, the screen over the app. No component adds a `keydown` listener
  of its own for a shortcut. When to stay quiet is one rule, `shouldFire` in
  `lib/hotkeys.ts`: never while typing, inside a menu or a dialog, mid-IME or
  on a repeat (moving through a list is the one key that repeats), **and never
  with ⌘ or Ctrl** — those are the browser's and the editor's (⌘B is bold), so
  Ogen binds no ⌘ / Ctrl + letter; the menu is `[` and nothing else.
  `[`, `]` and `?` allow Alt / AltGr, which German and Nordic layouts type
  them with; `?` and `/` arrive with or without Shift. `keyOf` reads a non-Latin
  layout's letter by its position (`event.code`), so `g`, `j` and `[` work on a
  Ukrainian keyboard. The app's own: `[` the menu, `]` the right rail (the same
  toggle as Ask Ogen), `o` the assistant with its composer focused, `?` the
  sheet, and `g` then a letter — one per menu place, `h` the Inbox, `y`
  Activity, and inside a campaign each narrows to the campaign's own (the
  Inbox to its Overview), which is the nav's campaign filter again. `← →`
  *step* (a calendar's period, the post screen's previous and next post) and
  `↑ ↓` / `j k` *move* within a list (`docs/conventions/lists.md`); `/` is
  the filter's add. On the calendars, Space peeks at the message of the post
  under the cursor and `n` / `p` walk its other posts (CON-637); in the peek
  ↑ ↓ move and Esc shuts it. The cheat sheet (`ShortcutsSheet`) is drawn from the
  table, each `g` row with its place's glyph and hue (`placeGlyph`) and each
  group with its own glyph, so a key added to the table is a row in the sheet
  — except a dialog's, which only shows when flagged `inSheet` (the peek's,
  CON-671). A dialog's keys are its own, so two dialogs may share one (the
  peek's Esc and the move question's).
  The Profile's Keyboard card turns every one-key shortcut off for the device
  (`settingsStore.singleKeyShortcuts`, WCAG 2.1.4).
