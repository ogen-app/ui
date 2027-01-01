# Technical Decisions

The choices in this codebase that are non-obvious or easy to undo incorrectly,
with the rationale. Read this before "simplifying" any of them — most encode a
constraint that isn't visible at the call site. Each entry cites where the
decision lives.

## Decoupled SPA + same-origin `/api` proxy _(CON-98)_

**Decision.** The UI is its own repo and deploys independently; the Go API no
longer embeds it. All requests use app-relative `/api/...` paths, proxied
same-origin (Vite dev server locally, Caddy in the container).

**Why.** Independent build/deploy cadence for front-end and back-end. Keeping
requests same-origin means **no CORS** and the `HTTPOnly` session cookie flows
normally. A direct cross-origin wiring is still supported by setting
`VITE_API_URL` at build time, but then the API must allow the origin via CORS
with credentials and share the registrable domain for the `SameSite=Lax` cookie.

**Where.** `README.md`, `services/api/base.ts`, `vite.config.ts` proxy,
`Caddyfile`.

## Server-down vs. not-authenticated are distinguished

**Decision.** A rejected `fetch` (network/DNS/refused, or HTTP ≥ 500 on the
session probe) throws a dedicated `ServerUnavailableError`; an HTTP 401 does not.
The root guard routes the former to `/server-unavailable` and the latter to
`/auth/login`.

**Why.** "The backend is down" and "you're logged out" are different states with
different UX. Collapsing them would bounce users to the login screen during an
outage. The session probe is also memoized and **never caches a failure**, so a
transient blip doesn't stick.

**Where.** `services/api/errors.ts`, `services/api/sessions.ts`,
`routes/__root.tsx` `beforeLoad`.

## Post status machine mirrors the server {#status-machine}

**Decision.** `lib/postStatusMachine.ts` re-implements the server's
`ValidPostTransitions` and per-edge action metadata on the client.

**Why.** The UI must gate buttons, labels, and blockers without a round-trip.
The server stays the source of truth and rejects any unlisted edge with a 400,
so the client copy is an optimization, not the authority.

**Contract.** When `models/post.go` changes its transitions or the
platform-required rule, update this file to match. The same "mirrors a Go file"
contract applies to `lib/assetStatus.ts` (upload limits + error strings) and
`buildPlatformViews` gating.

## Cancel is not a status transition {#cancel-vs-transition}

**Decision.** Unscheduling a `scheduled` post calls
`POST /api/posts/:id/cancel` (a `cancel` mechanism), **not** a `PUT` that flips
the status. The post stays `scheduled` until the Zernio cancel job confirms;
the UI learns the new status by polling.

**Why.** A plain status `PUT` would flip the local status while the auto-publish
job keeps running — the publisher would then publish a post the user believed
was unscheduled. The `mechanism: 'cancel'` vs `'transition'` split in
`ACTION_META` encodes exactly this, and `usePost`/`usePostStatusActions` route
by it.

**Where.** `lib/postStatusMachine.ts`, `hooks/usePost.ts` (`cancelScheduled`),
`services/api/posts.ts`.

## Scheduling uses the dedicated endpoint, not the status PUT {#schedule-endpoint}

**Decision.** The `ready_for_publish → scheduled` edge calls
`POST /api/posts/:id/schedule` (a `schedule` mechanism), not a `PUT` that flips
the status. The server validates `scheduled_at` there (required, in the
future) and routes auto- vs manual-publish through the workspace allowlist;
the response carries the routed status, which the UI adopts as-is.

**Why.** The PUT path also accepts this edge, but its server side
(`schedule.Service.RouteAndPersist`) deliberately skips the date validation —
"the PUT path keeps its historical, narrower behaviour". A dateless or past
`scheduled_at` through PUT enqueues a Zernio submit that publishes almost
immediately (the submit job falls back to `now + 1min` when the date is nil).
The dedicated endpoint rejects both with a 400. The FE additionally blocks
the action client-side (`getTransitionBlockers` requires a future date on
both schedule edges).

Two deliberate asymmetries:

- **"Schedule for manual publish" stays a plain PUT.** The schedule endpoint
  always routes by the allowlist, so it would send an allowlisted platform to
  auto-publish against the user's explicit manual choice. The PUT edge is
  respected by the server (no routing, no Zernio job); its date is a reminder,
  validated client-side only.
- **`scheduled_at` is locked while `scheduled` and once `published`**
  (`canEditScheduledAt`). The Zernio submission is handed the publish time
  right after scheduling, so a later PUT would change the displayed date
  without moving the actual publish — the calendar drag and the settings-form
  date picker both refuse. Unschedule (cancel), then re-schedule.

**Where.** `services/api/posts.ts` (`schedulePost`), `hooks/usePost.ts`
(`schedule`), `lib/postStatusMachine.ts` (`mechanism: 'schedule'`,
`getTransitionBlockers`, `canEditScheduledAt`),
`components/campaigns/calendar/PostCard.tsx` / `WeeklyCalendar.tsx`,
`components/posts/editor/PostSettings.tsx`. Server:
`src/handlers/posts.go` (`Schedule`), `src/post_actions/schedule/schedule.go`.

## The Query cache doubles as the post editor's document store

**Decision.** `usePost.changeDoc()` mutates the cached post in place
(`structuredClone` → mutate → `setQueryData`) and debounces the PUT (600ms),
rather than holding editor state in a separate store.

**Why.** One source of truth for the open post, instant local echo, and free
reuse of Query's caching/polling. A **generation counter** prevents a slow,
in-flight save from clobbering a newer edit, and pending saves **flush on
unmount** so navigation never drops an edit.

**Where.** `hooks/usePost.ts`. Campaign forms use the analogous autosave in
`components/forms/campaignBriefForm/shared.ts` (500ms, version-tracked).

## A document set is written through its own endpoints, never through the record {#asset-membership}

**Decision.** Attaching and detaching documents goes through four endpoints of
their own (CON-233, [ogen#138](https://github.com/ogen-app/ogen/pull/138)) —
`POST`/`DELETE /api/campaigns/:id/assets` and the same pair on posts — and the
two id lists they write, `campaigns.asset_ids` and `posts.used_asset_ids`, are
**absent from the whole-record PUT payloads**. `campaignToPayload` and
`postToPayload` no longer name them; the server reads them presence-aware and
drops the omitted column from its `UPDATE`, so an ordinary save leaves the
stored set alone.

**Why.** Both fields were being written by read-modify-write over a
whole-resource PUT, which is two bugs. Concurrent writers lost ids — three
uploads finishing together each wrote the set *it* had read — and the client
compensated with a promise queue per resource, a re-read immediately before each
write, and (on posts) a flush-and-verify retry loop. Worse, the field shared a
payload with the editor's autosave: a keystroke inside the 600ms debounce cloned
the pre-attach list and its flush put the document straight back off the post.
None of that is fixable on the client, because the race is between two writers
of one column. Server-side it is one atomic statement — `jsonb_agg` over the
union `WITH ORDINALITY`, or `col - id` — so ids keep their order, a repeat add
is a no-op, and concurrent adds serialize on the row lock.

**The flag is derived, not sent.** `campaigns.use_assets` is maintained by the
same statement: attaching turns it on, detaching the last document turns it off.
It cannot be the client's decision. Generation checks the flag *before* the set
(`resolveAssets` returns early when it is false), so a campaign whose documents
were attached with the flag left off shows a full list and writes from none of
it — and `use_assets: true` over an *empty* list is how the server still spells
"every asset in the workspace", so a client that cleared the set and left the
flag would hand the campaign the whole workspace bank. Both are invisible on
screen.

**Consequences.** The per-resource write queues, the pre-write re-reads and the
retry loop are gone (`lib/campaignMembership.ts`, `lib/postSources.ts`).
Detaching a source is `removePostAsset`, not a `changeDoc` that rides the
autosave — the autosave cannot write the field at all now — though the
optimistic paint still goes through `changeDoc`, because a keystroke inside the
debounce clones the *pending* copy and a cache-only edit would be dropped. For
the same reason a save's response is no longer evidence about the set: it
carries the row as the server read it, *before* an attach that may have landed
since, so `withHeldSources` (`lib/postCache.ts`) keeps what the cache holds over
what the PUT answered. Note that `published_url` sits in the same payload and is
listed rather than omitted (CON-165) — the handler defaults *it* away on
silence. The two fields are opposites, and a payload builder that treats them
alike is wrong about one of them.

**What is left.** One read before each campaign write, to catch a campaign still
in the legacy whole-bank state and pin it to the bank first — otherwise
attaching one document collapses "everything" to that document. The cache
answers only the negative (a campaign can leave that state but never enters it),
so an ordinary set is proof and a cached sentinel is re-read. The pin rides
along with the write as one union rather than being a step that could be
skipped. A sentinel campaign over an *empty* workspace is left as it is: there
is nothing to pin to, and "everything" and "nothing" are the same campaign until
somebody uploads something — which is the visit that pins it. All of it dies
with a backfill of those rows.

## The Campaigns list batches posts instead of moving the rules {#batched-summaries}

**Decision.** The list gets its post data from one shared query —
`GET /api/campaigns/summaries` via `useCampaignSummaries` — returning a slim
projection (`PostSummary`) of every post in the tenant, grouped by campaign.
Each `CampaignCard` reads `data?.[campaign.id] ?? []` and runs the unchanged
`lib/campaignReadiness` rules over it (CON-152, fixing the N+1 in CON-127).

**Why not compute the verdict server-side.** That is the endgame
([attention-rules.md](./attention-rules.md#asks-for-the-backend) §6), not this
change. Aggregate counts cannot reproduce the badge — `manual-publish-due`,
`slot-collision`, `pipeline-gap`, `behind-pace` and the drift family all need
per-post `scheduled_at` / `platform_id` / `platform_post_type` and the *local*
clock. A reduced server-side set would make the list disagree with the Overview
behind it, and would hand the server a timezone problem the client doesn't have.

**Why a sibling endpoint, not fields on `GET /api/campaigns`.** Campaign
metadata and post state go stale on different events; the query keys are
already split for that reason (`campaignPostsKey` vs `campaignOverviewKey`).
`CAMPAIGN_SUMMARIES_KEY` is workspace-wide, so `invalidateCampaignPosts` fires
it once for every card rather than per campaign.

**Consequences.** `contentSnapshot` is generic in its post type rather than
merely widened: its counts work off a projection, but `upNext` /
`recentlyPublished` hand posts back out and the Overview renders their titles,
so it returns `T[]`. Campaign detail views (list, calendar, overview) keep
`useCampaignPosts` — they genuinely need full posts. The list does not fold in
assistant-streamed drafts the way `useCampaignPosts` does; new posts appear on
the next invalidation. Accepted: streaming is a detail-view concern.

## The calendar card reads the post row and nothing else {#calendar-card-media}

**Decision.** `PostCard` draws its leading image from `post.cover_url` and
its problem flag from `hasVisibleProblem(post)` — status, platform, post type.
Neither fetches anything.

**Why.** A week view renders a card per post from the list payload. Anything
needing a per-post request (`GET /api/posts/:id/attachments`, the server's
post-type rules) would cost one round-trip per card, so the card shows the
subset of `evaluatePost` that the list already answers. Everything it flags is
also a `fail` in the full check set; the reverse does not hold, so a clean card
is not a promise the post will publish — it understates rather than cries wolf.

**The picture is the server's choice, and it expires.** `cover_url` (CON-247)
is the post's first attachment a browser can draw — the thread root first, then
by position; a PDF's rendered first page, a video's poster frame, an image
itself — and is omitted when nothing qualifies. Picking it is one `DISTINCT ON`
per list on the server, which is the whole reason it is not worked out here
from the attachments. It shipped as a public URL and CON-368 signed it, because
the bucket serves no anonymous reads, so it is a **presigned GET** like every
other file URL. CON-547 made it the image's **display copy** — at most 800px on
the long edge, resized, never cropped, a still for an animated GIF — wherever
the image is larger than that, and signed it against a **10-minute window**:
two reads inside one window return the same URL, valid at least 15 minutes past
the read, so the browser caches it. Three things follow:

- **Nothing stores it.** It is not on `PostPayload`; the server never reads it.
  `media_urls` is no fallback either — nothing has ever written it.
- **The lists refetch inside the window** (`PRESIGN_REFRESH_MS`, 10 minutes).
  The campaign's list has no range, so paging the calendar never refetches it,
  and without the interval a calendar left open would draw expired covers on
  the next week it showed. Focus refetches it too, once it is 30 seconds old —
  the interval pauses in a background tab, so a tab back after fifteen minutes
  would otherwise draw expired covers until the next tick. Both lists opt in
  (`COVER_REFRESH` in `hooks/usePosts`); the app default leaves focus off.
- **A cover that fails is dropped**, not drawn as the browser's broken-image
  glyph, and **tried again when the list next arrives** (`lib/failedCovers`).
  It used to wait for a URL that was not the one that failed; inside a signing
  window the refetch brings the same one back, so the failure is forgotten on
  arrival instead.

An attachment write answers with the attachment, not the post, so whoever adds,
moves or removes a file makes every post list stale (`invalidatePostLists`), and
`post.attachments.changed` on the broadcast stream does the same for everyone
else's tab.

Calendar Settings' *Show cards as image previews* switch was **hidden behind
`calendar-card-images`** while no card could draw a picture: it was on by
default and inert, which is the worst of the three states it could be in — a
switch already *on* says the pictures are missing for some other reason. The
flag was turned on after the re-test and deleted on 2026-11-18.

**Where.** `components/campaigns/calendar/PostCard.tsx`,
`lib/postValidation.ts` (`hasVisibleProblem`).

## A message is one card on the calendar, and its readiness is the server's {#calendar-adaptations}

**Decision.** An original and the posts adapted from it for other platforms —
one *message*; the API calls it a piece (CON-632) — are drawn together on both
calendars without anything painting the membership (CON-637). `calendarFold`
lays out a range: the original, or else the first member on screen in member
order (a *stand-in*, with a row back to it), carries the message as **one
card**; on the week it folds its same-day members in as 24px lines, and every
other member is a slim line that leads with its platform and greys the shared
title. The month never folds: the carrier keeps its card, every other member is
a line. The card ends in a footer — a ring, "3/5", the platforms — that opens
the **peek**, a non-modal overlay with every post of the message; a hover card
names the original on any member. Dragging, ticking and the ladder stay per
post: a line is its own link, list row, tick, outline and drag.

**Why it reads the summary rather than counting.** Each post read carries the
whole message as `piece` — its members' platforms, statuses and dates, and
`ready`, the server's count of those that are `ready_for_publish`, `scheduled`
or `published`. The card never computes readiness: a search that hides the
original still counts the whole message, and the ring, the hover card, the peek
and the posts list cannot disagree. A post that can't publish for a reason the
client alone sees (`hasVisibleProblem`: an ambiguous account, no channel)
drains and warns as before, but still counts if the server says it will go out
— the card does not second-guess the count. Placement is the other way round:
it reads each row's own `scheduled_at`, so an optimistic drag moves at once.

**Keeping the summary in step.** A save patches only its own row, so
`patchLists` copies the saved post's `piece` onto every row of the same message
(with `is_original` worked out again per row); otherwise a draft scheduled from
the editor would leave the carrier's ring stale until the next refetch. The
peek's read, `pieceKey`, sits under `['posts']`, so every list refresh and
`post.piece_changed` reaches it — which is why the list writes cancel their
**exact** key only: a prefix cancel of `['posts']` threw the peek's answer away
mid-drag. Any later mutation that changes membership, the original, or members'
dates or statuses calls `invalidateCampaignPosts`.

**On screen there is no noun for it.** "Original", "adaptations", "On 5
platforms", "3/5", "3 of 5 ready" — never set, piece, family, group or bundle;
and readiness is never "scheduled", since a post ready to go out by hand counts.

**Keys.** Space peeks at the message of the post under the list cursor, `n` /
`p` walk its members drawn on screen (`usePieceKeys`, through `useListKeys`'
`rowActions`); a Not scheduled card answers Space too, from the panel, since
it is no row of the list. In the peek ↑ ↓ move its cursor and the week greys
that post, and Esc shuts it ahead of the list's Esc (`peek.close`, the same
`dismiss` Radix calls first). The sheet lists those two as well: a dialog's
keys stay out of it unless the table marks them `inSheet` (CON-671). A hint
draws Enter as ↵ and Escape as Esc in every language, so the hints and the
sheet agree. The hover card is the same card on every member, Space and ↵
included, and follows the keyboard as it follows the pointer — 400ms on a
member reached by Tab, the list cursor or `n` / `p`, the ticking calendar's
row around the link included — and never during a drag.

**Moving a message (CON-638).** A dragged original moves at once, through
the ordinary PUT, like any post; only once that save has succeeded does the
calendar ask whether its dated adaptations should move by the same calendar
days — counted in the viewer's zone and sent with it as `tz`, so a drop across
a clock change is still a day and each keeps its wall-clock time. A bar when
every one can move — Esc is "only this post" and Enter "move them", ahead of
the list's own Esc and Enter — and a dialog listing who moves and who stays
when some can't (published and auto-publish keep their dates: the single
post's date rule, which the server's shift applies too); an info toast and
nothing to ask when none can. The dialog's sentence names each post that
stays and why — "Facebook is already published and Threads is scheduled, so
those two stay where they are; unschedule Threads to move it" — from two
whole catalogue entries, a lead and a stays sentence, never from fragments
(CON-672). "Move" is one `POST /api/pieces/:id/shift` leaving the original out,
not optimistic, and the toast is worded from the server's `moved` / `skipped`
rather than the prediction. The question never times out — ignoring it already
means "keep them where they are" — and a new drag or leaving the calendar drops
it; paging keeps it. Adaptations, a stand-in carrier and a post from Not
scheduled never ask. The dashed "Would land here" lines are lane entries like
any line, so the ladder budgets them, and they stay until the moved rows have
arrived so nothing flickers. A month cell fits its posts in the room its
lines leave: a cell too busy for its posts draws their density and the lines
after it (CON-672), and lines that would still run past the cell end in one
dashed "+3 more would land here" (`foldPreviews`, after the density's height
for the rows its marks wrap to, `densityHeight`), so no line sits in the next
week's row. That line is always drawn, so a landing day is never unmarked.

**Where.** `components/campaigns/calendar/calendarFold.ts`, `PostCard`,
`SlimLine`, `FoldedLine`, `MessageFooter`, `PostHoverCard`, `PiecePeek`,
`stores/calendarPeekStore`, `lib/postCache.ts` (`withPieceOf`); for moving,
`lib/pieceMove.ts`, `MoveQuestion`, `LandingPreview`, `stores/calendarMoveStore`,
`hooks/useCalendarDrop.ts`.

## A posts list folds a message into one row, on the client {#posts-list-folding}

**Decision.** Both posts lists draw an original and its adaptations — as many
as the list holds — as **one row** until it is opened (CON-640). `foldPosts`
(`lib/postFold`) runs over the rows the list endpoint returned: a message with
two or more of them becomes a row that is its **lead's** post plus a `fold` —
the original if loaded, else the first loaded member in the server's order —
placed where the lead stood. Every column reads the lead's own fields, so
sorting and grouping place the row by its original and nothing in the sort
knows about folding. A message with one post loaded stays that post's row,
with a platform stack after its title.

**Why on the client, and why nothing is fetched on open.** The list endpoint
answers unpaged, and every post carries its whole message as `piece` whatever
the filter. So the only posts of a message a list can lack are the ones the
filter left out, and `piece.size` already says how many: the row reads
"3 of 5" and, opened, ends in "2 more not shown by this filter". Fetching them
would draw rows the filter just excluded.

**`VirtualTable` learned children, generically.** `data` holds the top-level
rows only; an open row (`expanded`, keyed by `rowIdOf` — `fold:<pieceId>`)
is followed in the body by `subRowsOf`'s rows, drawn with the same cells
(`cellContent`) in their own order, unsorted and ungrouped, and a
non-interactive `subRowsFootOf` line that the list keys skip. A group head
counts `weightOf` — posts, not rows. The open set lives in `PostsTable`'s
memory and resets with the filter or the switch.

**Counting stays in posts.** The header box, `x`, the selection line and the
assistant all count posts; a folded row's box ticks or clears its loaded
members and shows partial state. The line adds rows only when folding folded
something: "24 posts · 17 rows", or "8 of 24 · 5 rows" filtered.

**The switch is a preference, stored like the sort.** "Adaptations under
their original" is `postsTableFold.<userId>` in `/api/settings`, `"off"` or
`"on"`, and nothing stored means on (`usePostsTableFold`). It shows only where
the unfiltered read has a post in a message; the Adaptations filter clause
rides the address like every other clause.

**What a folded row shows comes from 6.1-A, not the PRD** (CON-673). The
Format column is on by default and shows the post **type** in the platform's
words (`getPostTypeLabel`: "Text post", "Thread", "Carousel"), not the
editorial `content_format`, and the `content-formats` flag no longer gates
it. A folded row shows the type its loaded posts share, or "—" when they
differ (`sharedType`). Its Account cell is the platform stack at row size —
brand-coloured discs as big as the account avatars beside them — while the
calendar's cards keep the 14px marks (`PlatformStack` `size`).

**The posts list's selection floats, and moves status rather than dates**
(CON-673, 6.1-C). The filter line stays while posts are ticked; the bar
floats under the table's foot on its left edge — "2 selected", a rule, then
Schedule, Move to draft, Unlink and Delete, plain text, no Clear (Esc clears).
Schedule sends each post to `POST /schedule` at its own date with
`allow_promote`, so a draft is promoted on the way; Move to draft takes each
post along the status machine's edge — `cancel` from `scheduled`, a status
PUT from the rest. `planSchedule` and `planMoveToDraft` count what each leaves
alone, and the toast counts only what succeeded. The calendar's bar keeps the
date edits, which `PostSelectionLine` takes from its caller.

**Unlink is serial within a message.** `POST /api/posts/:id/piece/detach`
hands an original's role to the earliest remaining post and dissolves a
message left with one post, so two detaches of one message at once race.
`unlinkRuns` runs each message's posts one after another — adaptations first,
so an original hands over once, to a post that stays — and the messages side
by side. A 404 `not_in_piece` is a post already out (its message dissolved
under an earlier detach) and counts as done.

**Where.** `lib/postFold.ts`, `components/tables/bodyItems.ts`,
`VirtualTable`, `components/tables/postsTable/` (`foldCells`, `foldText`),
`hooks/usePostsTableFold.ts`, `lib/bulkPostEdits.ts` (`planUnlink`,
`unlinkRuns`, `planSchedule`, `planMoveToDraft`),
`hooks/useBulkPostActions.ts`, `components/campaigns/BulkActionsBar.tsx`
(`PostsListSelectionBar`), `components/campaigns/calendar/PlatformStack.tsx`.

## The post screen moves between a message's posts, and adds to them {#post-screen-adaptations}

**Decision.** A post that is an original or an adaptation opens with a
strip of its message's posts (CON-639): one tab each, a **link** to that
post's own route — not a tab switch — so the browser's Back and the "3 of 12"
pager keep working, and `n` / `p` step through them. Overview's "On N
platforms" lists them on every post, with the two ways to add one, Adapt and
Link; a post in no message reads "On 1 platform", which is how those are
found before there is a strip. Make this the original and Unlink are a
section row's ⋮ and the bar's, where they lead the menu over a rule; adapting
to several platforms is not on the bar's ⋮ but on the Adapt menu, the strip's
"+ Adapt" and the section's button.

**The mockups, not the PRD, decide how it looks** (CON-674, from the #377
drift review). The strip is a framed box in the writing column, above every
notice and level with the editor card: the ring and "3/5", the message's
platform stack and a rule, then tabs reading mark, name, "Original", status —
the open one underlined, a behind post's with an orange dot on every post of
the message — and "+ Adapt" last. The behind notice loads the original-diff
as soon as the post is behind and open to carrying over, because its sentence
says who changed the original (`changed_by`: "You", a teammate by name, or
nobody named), what changed (a run's `paragraph`: "the second paragraph is
new"; several runs are counted) and which post still says the old thing
("This X thread") — `lib/behindNotice`, CON-668's fields; without the diff
the clause goes, colon and all. Adapt's rows list only the accounts the
message has no post on, each with the type the copy becomes there
(`copyType`, the server's rule mirrored), and the dialog gives every row a
type dropdown of what the platform publishes and the campaign allows, sending
`post_type` for each. Unlink doesn't toast: the strip going is the answer.

**Adapt always starts from the original.** A single pick clones
`piece.original_post_id` with `link: true` and `title: null` — the server
keeps the original's title for a linked copy, so only Duplicate without
linking still adds "(copy)" — and the several-platforms dialog is one
synchronous `POST /api/posts/:original/adapt` (up to 8 accounts), which the
server also resolves to the original whichever member it is given. Membership
is per account, not per platform, so two LinkedIn accounts can each carry an
adaptation: Adapt's rows and the dialog's are one per connected account
(`lib/adaptTargets`); the dialog greys the message's own, the menu leaves
them out. The spread line under "When"
is a free dry run of the ticked targets, debounced. A partial run keeps the
dialog with each row's reason and retries only the failures.

**One refresh for a message change** (`lib/adaptationsCache`): the lists (and
the calendar's peek under them), and the editor copy `['post', id]` of every
member before and after the change — but the open post is re-read and only
its message fields (`piece`, `behind_original`, `original_changed_at`,
`adapted_from_version_id`) patched in, because a refetch of the editor's key
would land over an edit not yet saved. A delete reads the deleted post's
message from the cache first (`messageMatesOf`) so the posts left behind drop
it from their strips.

**Catching up is a one-off on the autosave.** Carry the change over flushes
the editor, asks the server for a proposal (nothing saved) and lands it as
an unsaved edit, like typing. The save that takes it must send
`caught_up_to_version_id`, but `postToPayload` restates the whole post every
save, so the field is never on it: `usePost.catchUpOnNextSave` holds the
version for the next flush of that post only, and a 422
`version_not_of_original` — the original moved on again — saves the words
without it. Undo puts the words back and, if the carried text was already
saved, sends the earlier `adapted_from_version_id` so the post is behind
again. The notice keeps its own phase so Undo outlives the save that marked
the post in step.

**Where.** `components/posts/editor/AdaptationStrip`, `AdaptedFrom`,
`components/posts/adaptations/` (section, menu, dialogs, notice,
`useMessageActions`), `hooks/useAdaptations`, `lib/adaptationsCache`,
`lib/adaptTargets`, `lib/adaptDialog`, `lib/behindNotice`,
`lib/threadSplit` (`copyType`), `usePost.catchUpOnNextSave`;
`components/ui/line-diff` (moved from the assistant to be shared).

## A message is measured by the server, and only what means the same is added up {#message-analytics}

_(CON-635 backend, CON-641 UI.)_ A message — an original and its
adaptations — is measured in three places: "Across platforms" on the post
screen, the Performers card's **Each message**, and a campaign's "Where each
message worked". All three read CON-635's endpoints
(`/api/analytics/pieces/:id`, `/performers?group=message`, `/messages`), and
nothing on the client groups analytics rows or sums them. The server knows
which posts were members when they were measured; a client grouping by today's
`piece` would move a post's numbers between messages every time it was linked
or unlinked.

**Only what means the same on every platform is added up.** Reactions,
comments, shares, link clicks and the interactions they make are summed — a
message's interactions count its link clicks (CON-669's `interactions`, as
7.1-A's 1,833 does), on the post screen and on the board by message alike, so
a message has one figure everywhere; the board by post keeps likes + comments
+ shares. Who
saw a post is not: LinkedIn counts impressions, Facebook reach and TikTok
views, and their sum is a number nobody counted. So "Seen by" is a column of
the side-by-side table, labelled by the metric each platform sent, and never a
tile. A post waiting for its platform is left out of the sums and the count
above them ("All 2 posts added up"), and its row is one quiet cell rather than
four zeros.

**A rate is compared only with its own platform's usual.** An engagement rate
of 2% is good on one network and poor on another, so the lead sentence, the
table's last column and every cell of the grid say how far a post was from
*its* platform's typical post (`against_typical`, and the server's
`direction` — the 1.2/0.8 thresholds are not mirrored here). The grid never
shows the rates themselves. The words a screen reader hears are the server's
direction; the colour follows the figure's sign (CON-675), so "−5%" is red
even where the server calls it about usual — 7.1-A and 7.1-C draw it so.

**Each message is a row on the board, not a different board.** The switch is
`group` in the address, so a link carries it, and the post board's read is off
while it shows. Ranking by message has no By picker (the server ranks on
interactions only) and no ticks: "make more like these" is about posts, and the
board's ticks are dropped when it switches. The switch is the card header's
`control` in both modes, and the post board's By picker opens its body
(7.1-B, CON-675). A message counted from one post reads "LinkedIn ·
Northwind" under its account's picture — the server names the account from the
post's own social account where the analytics row has none (CON-658,
CON-669). That, not the platforms' count, is what
makes a row one post: `platforms` lists each platform once, so a message on two
LinkedIn accounts is "1 platform".

**The grid is a campaign's.** `/messages` refuses a request without a campaign,
and its columns are the platforms, so the scope bar's platform filter cannot
reach it; the card says so under it when a filter is on. It is a heat map
(7.1-C): every cell a tinted tile that is the link to its post (`tileTint`),
its text the foreground colour so each tint passes contrast.

**Names are the mockups' short ones.** "X", not the catalogue's "X (Twitter)",
on all three surfaces (`platformName` in `analytics/format.ts`).

## Personal preferences namespace themselves into the tenant settings table {#user-scoped-settings}

**Decision.** Calendar preferences (first day of week, hidden days, which rows
a card may draw, whether pictures back them) are stored **per user**, under the
key `calendar.<userId>` in the backend's `/api/settings` key/value store. They
used to be a `persist`ed Zustand store; they are server state now, so they live
in the Query cache like everything else fetched.

They were also filed **per campaign** until 2026-09-18, on the reasoning that a
launch campaign somebody works weekends on and an evergreen one they don't
shouldn't share a week shape. What that produced in practice was a preference
the user had to set again in every campaign they opened, and which then drifted
— the same person reading the same posts through two different cards depending
on which way in they took. Which days you want to see is a fact about how *you*
read a calendar, not about the campaign you are reading; the workspace calendar
is what settled it, since it has no campaign to be filed under at all. Nothing
was migrated: a blob under the old key is simply no longer read, and the first
visit afterwards starts from the defaults.

**Why.** The API has no user-scoped store — `settings` is **tenant-scoped**
(`tenant_id` + `key` as the primary key) and `users` has no preferences
column — so the only identity available is the one we put in the key. This
buys preferences that follow the user to another browser without a backend
change. The cost is real and bounded: `GET /api/settings` lists every key in
the tenant, so anything written this way is readable by every teammate. **Do
not** store anything sensitive behind `userScopedKey`. A proper
`user_settings` table is the eventual fix.

The same goes for the newest release a reader has opened from What's new
(CON-652), so its dot stays cleared on another device — but keyed by
**email**, `whatsNew.<email>`. `current_user`'s id is the *default*
workspace's membership, so a key built from it names someone else to this
workspace's settings once the default changes; for a marker whose whole job
is not to come back, that mattered. The calendar and posts-table keys share
the flaw and still use the id.

**Where.** `services/api/settings.ts` (`userScopedKey`, `getSetting`,
`putSetting`), `hooks/useCalendarSettings.ts`. Writes paint from the cache
first and the PUT is debounced 500ms behind them — flipping six day switches
costs one request — with a flush on unmount, the same shape as the post
editor's autosave.

## The right rail holds only the assistant {#panel-memory}

**Decision.** The right rail (`RightSidebar`) hosts the assistant and nothing
else. Its whole state is one persisted boolean, `settingsStore.assistantOpen`,
written only by clicks — Ask Ogen, `o`, `]`, the panel's X, and the buttons
that hand the assistant a task. Components ask
`selectActivePanel(state) === 'assistant'`.

**Screen panels left the rail** (2026-11). The rail used to host panels that
belonged to one screen: the calendar's settings and unscheduled posts, and the
post editor's settings, preview, quality and version history, portalled in
from the post route. That took a model of its own — a remembered choice per
screen (`panelMemory`), a route declaring which screen was under the rail
(`usePanelScope`), and a resolver that fell back to the assistant when the
remembered panel had nowhere to render. It worked, but every one of those
panels put the assistant away to show something about the page in front of
you, and the assistant is about the work. So the calendar's two became its own
drawer (`CalendarDrawer`, `settingsStore.calendarDrawer`), and the post
editor's became tabs in the editor's own side column — overview, preview,
checks, quality, sources, notes and history (`components/posts/editor/PostSideColumn`,
the tab remembered in `settingsStore.postTab`, one choice for every post).
The first is an **Overview**, not a settings tab: the settings plus one line
from each of the others — the checks' verdict and the score, the first notes,
the sources — because a tab is only opened by someone who already knows to
care about what is in it, and nobody opens one called Quality to find out.
Both sit beside the page and open alongside the assistant. With one panel left
the model had nothing to resolve, and it went.

**The assistant is open on first run.** It is the product, and hiding it
behind a button in the corner buries the thing the app is for. A default, not
a rule — close it once and that sticks, everywhere. Navigating never closes
it: following a thread's "open the post" link asks to see the post, not to
dismiss the assistant that wrote it. Closing only collapses the column; the
assistant stays mounted, so a running thread keeps working.

**`]` is the same toggle as Ask Ogen.** It used to hide the rail with a flag
of its own (`rightRailHidden`), so it could bring back whichever panel had
been showing. With one panel, hidden and closed are the same thing.

**Rehydration reads the old shape once.** A blob saved before this change
holds `panelMemory: { assistantOpen, scoped }` and perhaps `rightRailHidden`.
The store's `merge` turns that into `assistantOpen` — closed if it was closed
or put away with `]` — and drops the old keys, so nobody who had closed the
assistant finds it open again.

**Where.** `stores/settingsStore.ts` (`assistantOpen`, `toggleRightPanel` /
`openRightPanel` / `closeRightPanel`, `selectActivePanel`, the rehydration)
and `components/layout/RightSidebar.tsx`.

## A campaign remembers where you were in its posts {#posts-place}

**Decision.** Each campaign remembers the arrangement its posts were last read
in and the day the calendar was drawn around — `{ view, anchor, granularity }`
per campaign id, in `settingsStore` (localStorage). The post editor's back arrow
and the sidebar's **Posts** row restore all of it, the list included; the entry
points that name the *calendar* — the overview's calendar card, a bare
`/campaigns/:id/calendar` URL — restore the date and granularity but never
redirect to the table.

**Why.** A campaign's posts are usually not in the current week: you plan
September in August. So "today", which every one of those links used to
hard-code, is the one week reliably guaranteed to be empty, and each return trip
through a post cost the user the navigation they had just done.

`granularity` is stored rather than derived because the list is neither
granularity, and something that opens a calendar after a trip through the table
still has to pick one — without it, it would guess "week" at someone who reads
their campaign by the month.

**Why not `history.back()`.** It has nothing to go back to when the post was
opened from a pasted URL or a new tab, and a button is not a link: the arrow
would lose middle-click, right-click and the status-bar preview that every other
navigation in the app has. The cost of keeping a real `<Link>` is that the back
arrow is two branches, since a `<Link>`'s params are typed off a literal `to`.

**Consequences.** The calendar writes the memory on every anchor change, so
`rememberVisit` returns its input unchanged when nothing moved and the store
skips the `set` — otherwise every arrow press would notify the sidebar and the
post header. The default reads the clock and so is a fresh object each call,
which is why the hooks subscribe to the stored entry (stable, or `undefined`)
and derive the default outside the subscription. Views are the only writers: a
redirect or a programmatic navigation must not be saved as the user's choice.
Rehydration distrusts the blob — a malformed anchor here would not render wrong,
it would put the router into `beforeLoad`'s normalising redirect on every
navigation.

`DeletePostDialog` is deliberately **not** wired to this: after deleting a post
it lands on the week that post was going out, which is a different and better
answer than where the user came from.

**Where.** `lib/postsPlace.ts` (pure, with `postsPlace.test.ts`),
`hooks/usePostsPlace.ts`, `stores/settingsStore.ts` (`rememberPostsPlace`),
recorded by the two views and read by `PostBar`, `AppSidebar`,
`OverviewCard` and the bare-calendar redirect.

## The posts table's sort order follows the user, not the device {#posts-table-sort}

**Decision.** The posts list defaults to **schedule date, earliest first**, with
unscheduled posts last. Whatever the user sorts by instead is stored server-side
under `postsTable.<userId>` and applies to every campaign's list (CON-170).
`usePostsTableSort` owns it; `VirtualTable` gained an optional controlled
`sorting` / `onSortingChange` pair so a caller can persist an order the table
knows nothing about.

**Why schedule date.** A content calendar is read forwards — what goes out next.
The previous default was title A–Z, which is the one order nobody plans in.
Nulls sort last in *both* directions: "not scheduled yet" is not "scheduled at
the beginning of time", which is what a raw `null` compares as. The column
therefore maps `null → undefined` in its accessor so TanStack's
`sortUndefined: 'last'` can take it.

**Why the server, when the right sidebar's memory is in localStorage.** These
look like the same problem and aren't. Whether the rail is open is about the
shape of one window — it is display noise, it is genuinely per-device, and putting it in the
tenant-wide settings table would broadcast it to the workspace for no gain
([#panel-memory](#panel-memory)). A sort order is a working habit: someone who
reads this table newest-first wants that on their laptop and their desktop, and
CON-170 asked for the `tenant_id : user_id_{KEY}` shape explicitly. The cost is
the one documented at [#user-scoped-settings](#user-scoped-settings) — every
key is readable by the whole workspace — and a column id is not sensitive.

**Account-wide, not per campaign.** A per-campaign key would make the same list
arrive sorted differently depending on which campaign you opened, which reads as
a bug rather than a memory.

**The table waits for it.** `isPending` holds the skeleton rows until the stored
order has been read, rather than drawing the default and re-sorting a moment
later. Rows jumping after paint looks broken, and on a long list it loses the
row the reader was looking at.

**Stored values are distrusted on the way in.** `parsePostsSort` drops entries
that don't name a column in `SORTABLE_POST_COLUMNS` and falls back to the
default, so renaming or retiring a column can't leave someone's saved preference
pointing at a column that no longer exists. The parser is where this feature's
tests are (`usePostsTableSort.test.ts`) — the stored blob is its only input the
app doesn't control.

**Where.** `hooks/usePostsTableSort.ts`, `components/tables/VirtualTable.tsx`
(controlled sorting), `components/tables/postsTable/index.tsx`,
`routes/_authenticated/campaigns/$campaignId/list.tsx`.

## The marketing-email opt-out gets its own endpoint {#email-preferences}

**Decision.** The Profile switch reads and writes
`GET`/`PUT /api/users/:id/email-preferences`, a route that does not exist yet —
`services/api/emailPreferences.ts` carries the contract and
`emailPreferences.test.ts` states it executably. The section ships behind the
`email-preferences` feature flag, off, so `develop` doesn't carry a card that
can only fail. It is **not** a `userScopedKey` in `/api/settings`.

**Why.** CON-154/CON-155 built the entire suppression engine server-side, but
every endpoint it exposes is public and token-gated: it verifies a signature
lifted from an email footer, not a session, so none of them can answer "is the
person on this page subscribed?". Routing the switch through `/api/settings`
instead would have avoided the new endpoint and been wrong twice over — that
store is tenant-scoped and readable by every teammate (see
[#user-scoped-settings](#user-scoped-settings)), and it would have created a
*second* record of subscription state that the emailed unsubscribe link doesn't
update. One `email_suppressions` row, two ways to reach it.

**The two booleans.** `marketing` is the subscription; `delivery_blocked`
reports a `scope='all'` suppression, the row a hard bounce or spam complaint
writes through the Resend webhook. They have to be separate because
`RemoveMarketing` doesn't touch an `all` row: a bounced address can be
subscribed and still receive nothing. The UI disables the switch and says so
rather than offering a toggle that can't take effect.

**Where.** `services/api/emailPreferences.ts`, `hooks/useEmailPreferences.ts`,
`components/profile/EmailPreferencesSection.tsx`. The switch sits outside the
Profile page's `SettingsSaveProvider` — it applies on flip, because a control
that looks applied and is actually queued behind a header Save button would let
someone leave believing they had unsubscribed.

## Explanatory copy is dismissible, and dismissal is permanent {#explainers}

**Decision.** Copy that teaches how a screen works goes in an `<Explainer>`,
not in a bare `<p>`. It carries a close button; closing it is remembered and
the note never comes back. Dismissals are a `dismissedNotes: string[]` field on
the persisted `settingsStore` — device-local, in `localStorage`.

**Why.** Text that is exactly right on a user's first visit is furniture by
their tenth, and no single wording is both. Rather than pick one and lose the
other, the copy is written for the first read and the user is given the way to
end it.

**Why local rather than `userScopedKey`.** The first version put dismissals in
`/api/settings`, so a closed note stayed closed on the user's other machine.
That is the wrong trade for this: the table is
[tenant-scoped](#user-scoped-settings), so every teammate would read a row
recording which tips you closed, and the note could not render until a request
resolved — a fetch, a loading gate, and a rollback path, all to remember that
someone clicked an ✕. Seeing a tip once more on a new laptop is a smaller cost
than any of that. Preferences that carry real content (calendar layout) still
belong in `userScopedKey`; display noise does not.

**Consequence — the constraint to hold.** An Explainer may only ever contain
*teaching*. Anything a user needs while working — a count, a warning, a
validation message, a link they'd look for twice — must live outside it, or it
vanishes for everyone who closed the note. When adding one, check the screen
still reads correctly with it deleted.

**Where.** `components/page-primitives/Explainer.tsx`,
`stores/settingsStore.ts` (`dismissedNotes`, `dismissNote`). First use is the
campaign Assets page (`campaign-content-sources`). Ids are stable identifiers —
renaming one un-dismisses it for everyone who already closed it. There is no
"show help again" control; `resetAllSettings()` clears the set, and for
testing, `localStorage.removeItem('settings-store')` does it from the console.

## Poll narrowly, only while a backend job is in flight

**Decision.** Polling is enabled conditionally, not globally: post refetch runs
only while `scheduled` (5s), asset rows poll only while `processing` (2s), and
Zernio health polls only while `degraded` (60s).

**Why.** These are the only windows where a status changes without user action
(publisher worker, PDF/embedding pipeline, integration recovery). Polling
outside them would waste requests. Global `refetchOnWindowFocus` is off for the
same reason.

**Where.** `hooks/usePost.ts`, `components/uploads/UploadRow.tsx`,
`hooks/useZernio.ts`.

## Platform display metadata lives on the client

**Decision.** The API supplies platform **IDs, publishers, cadence, and
constraints**; the user-facing **names, icons, brand colors, and post-type
labels** are hardcoded in `lib/platformDictionary.ts`. Platforms not in the
dictionary are dropped from the UI.

**Why.** Full control over wording and branding without a backend round-trip or
deploy, and a stable icon/color mapping. The trade-off: adding a platform
requires a UI change, not just a backend one.

## Disconnect is per account, and the scary confirm is earned {#disconnect}

**Decision.** The Disconnect control hangs off each **account row** in Platform
Settings, not off the platform row, and its dialog is two-step: the first
confirm attempts a plain `DELETE
/api/integrations/zernio/accounts/:id`; only if the server answers `409
account_has_scheduled_posts` does the dialog show the count and offer
`?force=true` (CON-133).

**Why.** The endpoint takes an account id, and since CON-150 a platform can hold
several accounts — a per-platform button would have had nothing unambiguous to
delete. The two-step exists because the count lives *only* in that 409: there is
no "posts by account" query to ask beforehand. Attempting first means the
alarming screen is shown exactly when it's warranted, instead of warning about
scheduled posts on every disconnect.

**Consequences.** A forced disconnect strands those posts: a soft-delete does
not clear their `social_account_id`, so they keep naming an account that is no
longer in the platform's active set — which is precisely the `mismatched` state
`resolvePublishingAccount` already reports. Recovering means unscheduling the
post (the account is locked while `scheduled`, see
[`#status-machine`](#status-machine)). Disconnect invalidates the **platform**
list, not post queries, because that list is what both the settings rows and the
composer's picker read.

## Video uploads bypass the API, and its rules come off the wire {#video-ingest}

**Decision.** A video attachment does not go through the upload endpoint the
way an image or PDF does. It is three steps — `POST
…/attachments/presign` for a short-lived PUT URL, a direct `PUT` of the bytes
to object storage, then `POST …/attachments/finalize` — and the third answers
with the same `attachmentResponse` an image upload returns, so everything
downstream treats the two alike (CON-148). `usePostAttachments.upload` picks
the path by `attachmentKind(file.type)`; nothing above it knows the difference.

Separately, the per-platform video rules are read straight off `GET
/api/platforms` (`video_constraints`), **not** mirrored into
`lib/platformMedia.ts` the way image and PDF rules are.

**Why.** The API buffers an upload in memory and caps it at 100 MB; video is
an order of magnitude larger, so the bytes must not touch the API process at
all. And `platformMedia.ts` exists only because the seeded image/PDF values
disagree with what the platforms accept — the video values were seeded by
CON-148 from the same Zernio docs that table is sourced from, so a second copy
would be two sources of truth and no correction.

**Consequences.**

- The PUT is cross-origin. `withCredentials` stays **off** — the URL carries
  its own signature — and the storage bucket must allow `PUT` from the app's
  origin, which is the first thing to check when an upload fails with a network
  error rather than a status.
- `Content-Type` on the PUT must match what presign was told; it is part of
  what the signature covers.
- The file-size ceiling is the one number we do *not* take from the server.
  `MAX_VIDEO_UPLOAD_BYTES` (500 MB, `lib/platformVideo.ts`) is Ogen's own
  ingest budget, far under both the API's 5 GiB cap and the seeds (YouTube is
  64 GB); the effective limit is always the stricter of the two, and
  `cappedByOgen` records which one bound so the rejection can name the right
  culprit.
- `duration_ms: 0` / `codec: ''` / a missing poster mean **video-service was
  unreachable**, not a zero-length file — the server accepts the upload
  unprobed by design. Anything rendering these has to omit rather than show a
  `0:00` that reads as a broken upload, and the duration rules simply don't
  fire on an unprobed video.
- Publishing a video with an empty title is blocked where
  `requires_video_title` is set (YouTube). Mirrored from
  `platforms.ValidatePostType`, and the field is the post's existing title —
  there is no separate video-metadata form, because the Zernio submit request
  models nothing else yet (CON-159).

## An asset opens as a document only if we know it is one {#asset-opening}

**Decision.** `AssetDocument` asks `assetScreen` (`lib/assetKind.ts`) which
screen an asset gets, and the editor is one named answer rather than the
fallback:

| Screen | Types | What it is |
| --- | --- | --- |
| `editor` | `null`, `MD`, `URL` | BlockNote, autosaving `content` |
| `extracted` | `PDF`, `DOC` | the chunks, read-only (`AssetExtractedView`) |
| `image` | `IMG` | the picture, alt text and description (`AssetImageView`) |
| `audio` | `AUDIO` | the player and transcript (`AssetAudioView`) |
| `unsupported` | anything else | a read-only state (`UnsupportedAsset`) |

Only the editor offers "Download as Markdown", since on every other screen
`content` is a placeholder, a description or a transcript.

**Why.** The screen used to treat the editor as its fallback: a URL asset still
being scraped got `ScrapeState`, and *anything else* got `AssetEditor`. That is
only safe while every asset is text, and the server's vocabulary grows without
asking the client — `MD | PDF` has since gained `URL` (CON-222), `IMG`
(CON-246), `DOC` (CON-280) and `AUDIO` (CON-282). `AssetEditor` seeds BlockNote
from `asset.content` and autosaves it back, so the first asset type whose
`content` is not a document is silently overwritten by anyone who opens it and
types. CON-105 wrote image assets with `content = "[]"`, which rendered as an
editable paragraph reading `[]` over a field meant to hold the image's
description (CON-16 D4). Filed as CON-235.

Three consequences worth keeping:

- **PDF left the editor** (CON-313). It was filed as a document on the argument
  that its extracted text is what the embeddings are built from — and that is
  still true, but the text was never in `content`. The PDF job, like the
  document one, writes chunks and leaves `content` at the upload's `"[]"`
  placeholder, so the editor showed every real PDF as two brackets. And since
  CON-312 the server refuses a changed `content` on PDF, DOC and AUDIO (409
  `content_locked`), because saving would re-chunk the text and lose the anchors
  the assistant cites ("Slide 4", "Sheet 'Q3' rows 10–24"). So the extracted
  screen reads `GET /:id/chunks` and shows each chunk under its label; the title
  is the only field it writes. The same placeholder is why the list states a
  PDF by its pages and a document by its size rather than counting words.
- **Saves send `content` only once it has been edited.** An empty or unchanged
  `content` keeps the stored value (CON-312), so a rename is a title-only PUT
  and can never trip `content_locked`. A `content_locked` that does arrive means
  the screen was wrong about what it had open; `useUpdateAsset` words it and
  re-reads the asset.
- **The fallback is a floor, not a destination.** A kind worth showing properly
  gets its own screen and stops arriving there — `IMG` first, then `DOC` and
  `AUDIO` — so what reaches `UnsupportedAsset` is only a kind this build has
  genuinely never heard of.

**One further consequence, found while wiring up images.** The asset update was
then a whole-resource PUT, so a payload naming only what changed erased the rest,
and every rename had been silently untagging the asset. That was fixed on the
server instead (CON-279): `alt_text` and `tag_ids` are presence-aware, so a
screen sends only the fields it owns. The image screen still debounces the
*asset* rather than each field, because two saves in flight each carry a stale
copy of the other's field and the second to land wins.

## English is bundled, every other language is a chunk {#i18n}

**Decision.** i18next + react-i18next, one namespace, with English statically
imported into the main bundle (`i18n/resources/en.ts`, one file per section in `en/`) and every other locale
behind an `import()` (`i18n/index.ts`, `LAZY_RESOURCES`). The chosen language
lives in `localStorage`, not in `/api/settings`. `?lang=es` forces one for a
page load and is then persisted like any other choice. Any load or switch that
actually has to fetch a locale is covered by a full-screen waiting screen held
for a minimum of two seconds (`MIN_LOCALE_SWITCH_MS`).

**Why each half of that.**

- **English bundled** — the app has to paint before any network request
  resolves, and it is the fallback for every key, so a translation that misses
  one shows real copy rather than a raw dotted path. It is also the
  overwhelmingly common case: opening the app in English costs nothing and
  shows no loader at all.
- **`localStorage`, not `/api/settings`** — the login screen has no session to
  read tenant settings with, and this is a per-device preference, not a
  workspace one. It sits alongside `dismissedNotes` in kind, though not in
  file: `bootstrapLocale` needs it *synchronously*, before React mounts, to
  decide whether the first paint is the app or the waiting screen, so it is
  read directly rather than through zustand's `persist` middleware.
- **`?lang=` is read and stripped before the router is created** — routes here
  declare strict `validateSearch` schemas that would drop an unknown key on the
  next navigation anyway. Stripping it with `replaceState` (not a navigation)
  keeps Back from landing on the same URL with the parameter still attached.
  Precedence is `?lang=` → stored choice → English; there is deliberately no
  `navigator.language` step, because inferring a language nobody asked for
  hides the fact that a translation exists behind a loader on first load.
- **The two-second floor** — a locale chunk arrives in well under a frame on a
  warm connection, and a UI that swaps language between two paints reads as a
  glitch rather than as something you did. The floor and the fetch race
  together (`Promise.all`), so a slow connection costs its own time, not that
  time plus two seconds.
- **Nothing unmounts** — the waiting screen is an opaque `fixed` panel over a
  still-mounted app, so a switch keeps scroll position, the query cache and any
  in-flight edit.

**The one screen that can't read from the catalogue.** `i18n/bootMessages.ts`
holds the waiting screen's own two lines for *every* language, in the main
chunk. It is what covers the fetch, so on a reload by someone whose language is
Spanish the Spanish bundle is precisely what has not arrived — read through
`t`, it would greet them in English on every single page load. Keep that file
to those two lines; everything else belongs in `resources/`.

**Zod schemas are factories, not constants.** A schema bakes its messages in at
construction, so a module-level `loginSchema` would freeze English forever. Each
is now `(t) => schema`, memoised on `t` by the hooks in
`hooks/useAuthSchemas.ts` — which also means a language switch rebuilds any
validation error already on screen.

**What has to be a key.** Every string the user can read: button and menu
labels, headings, placeholders, empty and error states, toast and validation
messages, tooltips, and the strings only assistive tech reads — `aria-label`,
`title`, `alt`, visually hidden text. The accessible ones are the ones that get
missed, because nothing looks wrong on screen when they stay English. Exempt:
developer-facing text (`console.*`, thrown `Error` messages, test fixtures) and
`bootMessages.ts`. A string that has to be picked before render — a status
label map, a `const` array of select options — moves inside a `(t) => …`
factory or a hook rather than sitting at module level; see the Zod note above,
which is the same failure in a different shape.

**Catalogue conventions** (also stated at the top of `resources/en.ts`): keys name the
place, never quote their own English; one key per sentence the user reads, with
`<Trans>` for a sentence that has a link or emphasis inside it; plurals use
i18next's `_one`/`_other` and spell out each form whole, because English
pronouns and Spanish agreement do not survive being stitched at runtime. Even
the list separators are translated — English writes "a, b, c, and d" where
Spanish writes "a, b, c y d". Button labels, destructive or not, are sentence
case in every language (`Delete account` / `Eliminar cuenta`), written into
the copy.

**Where.** `src/i18n/` (config, resources, boot messages),
`stores/localeStore.ts`, `components/layout/{AppLoader,LocaleSwitchOverlay}.tsx`,
`components/settings/LanguageSection.tsx`, `hooks/useAuthSchemas.ts`.

**A release gate per language, not per feature.** `LOCALES` carries an
`enabled` flag on each row. A disabled locale still compiles, still type-checks
against the English catalogue and still ships its chunk — it is simply not offered in the
picker, not accepted from `?lang=`, and not restored from a previous visit;
a stored preference for one is cleared, so it cannot lie dormant and switch
someone's language by itself on the deploy that releases it. The gate is on
those entry points rather than on `setLocale`, which keeps the switch covered
end to end by its tests while nothing but English is out. Per language rather
than one flag for i18n as a whole, because a locale is finished, reviewed and
released on its own schedule.

**Scope today (CON-174).** Converting a surface is per-area work, not a flag
day, and after four passes the app is in two states rather than one. Converted
whole: the auth screens, the sidebar, Profile, Workspace Settings, the campaign
calendar, the analytics surfaces, `/workspaces`, `/invite`, `/plans` with the
Plan & billing card, and the flag-gated Tasks and Activity features — the last
two because a feature written after the machinery landed has no reason to be
written in literals. Converted in **islands**: the post editor, the Campaigns
list and the Content Bank each hold catalogued copy for the parts a PR touched
(`posts.*`, `campaigns.*`, `content.*`) inside screens that are otherwise
hard-coded English. That is the rule working — you move the strings you touch —
but it means a file can hold both, and neither form is evidence about the one
next to it. Everything else is still hard-coded English and reads correctly,
because English is what `t` falls back to. Spanish is translated in full for
every key that exists and gated: with the app only part-converted, choosing it
today would yield a half-Spanish UI, and the copy has had no native review.
Releasing it is `enabled: true`.

## A flag can be forced per browser, on staging only {#staging-flag-overrides}

**Decision.** `useFeatureFlag`/`isFeatureEnabled` resolve
`readFlagOverrides()[flag] ?? FEATURE_FLAGS[flag]`. The override set lives in
**localStorage**, is set by a bookmarkable `?ff=tasks,-ideas` link or the
unlisted `/flags` panel, and the whole layer is inert unless the container
serving the page sets `DEV_TOOLS=1` — the dev deploy does, production does not.

**Why.** On a shared staging deploy the two audiences want opposite things: the
back end needs to exercise a half-built feature, and the copy team needs the app
to look like the app — a copywriter seeing unfinished work costs a round of
feedback about a decision nobody has made yet. Before this, the only way to give
one person a different answer was a branch and a deploy of their own, which is
exactly the tedium that stops people testing.

Four things follow, and each was a wrong answer first:

- **localStorage, not `/api/settings`.** That row is tenant-scoped and readable
  by the whole workspace ([user-scoped settings](#user-scoped-settings)), so a
  flag stored there would turn the feature on for the very people it is being
  kept from. Per-browser is the grain the problem has.
- **The link is the feature; the panel is for undoing.** `?ff=` is modelled on
  `?lang=` ([i18n](#i18n)) down to the `replaceState` strip and its position in
  `main.tsx` — read before `createRouter`, because route guards consult flags in
  `beforeLoad`. One bookmark per feature, and they compose.
- **Production never reads it.** One image serves development and production
  (CON-518), so the code is in every bundle and `DEV_TOOLS` is decided at page
  load from the container's environment (`config/runtimeConfig.ts`, via
  `/env.js`). With it off the stored key is never read, every writer returns
  before touching storage, and the panel's `lazy()` chunk is never fetched.
  This is what makes the promise real: in production, writing the localStorage
  key by hand — or calling the setters from the console — does nothing. Until
  CON-518 this was a build-time constant that removed the code from production
  bundles; one image for both environments traded that for a runtime check, and
  the guarantee that matters, that a stored override is ignored, is unchanged
  and tested. An unlisted URL is not a security boundary and is not asked to be
  one — the protection on the dev deploy is that seeing unfinished work requires
  deliberately switching it on.
- **Overrides announce themselves.** `OverrideMarker` sits above the assistant
  trigger (the CON-178 bottom-left corner is only empty in the content column —
  a viewport-fixed badge there lands on the sidebar's account row) whenever
  any flag is forced. Without it, an override left on weeks ago becomes a bug
  report nobody else can reproduce.

**Caveat worth knowing.** A flag hides UI, not data. Tasks writes its list into
the tenant settings row, so a teammate switching it on and creating tasks on
staging puts that data in the shared workspace — others just have no screen for
it. Same rule as always: a flag is not a permission.

**Where.** `config/flagOverrides.ts` (+ its test), the resolver in
`config/featureFlags.ts`, `devtools/FlagsPanel.tsx`, `devtools/OverrideMarker.tsx`,
`routes/flags.tsx`, `config/runtimeConfig.ts` and the `DEV_TOOLS` key that
`docker/entrypoint.sh` writes into `/env.js`.

## A thread is the body, split {#thread-sequence}

**Decision.** On X and Threads, a `thread` post is written in the same single
Markdown editor as every other post type, and the chain it publishes as is
**derived from the body** — never authored separately, never a second copy of
the words. A thematic-break line is a break; with no divider in the body it is
broken up to fit the platform's per-post ceiling. The only thing stored beside
the body is which post carries which file. Shipped unflagged 2026-09-18
(CON-196).

**And the derivation is the server's** (CON-284 R2, ogen#144). `posts.content`
is canonical and `thread_segments` is `platforms.SplitThread` run over it on
every write; this client reads the result through
`POST /api/posts/thread/preview` rather than cutting anything itself. The
authoring model below is unchanged — it is the one the back end adopted — but
every sentence about *where* the cut is made now describes a server rule.

**Why.** Zernio publishes a chain from `platformSpecificData.threadItems` on
both networks: "the first item is the root post and subsequent items become
replies in order", and "when `threadItems` is provided, the top-level `content`
field is used only for display and search purposes, it is **NOT** published"
(docs.zernio.com/platforms/threads, /platforms/twitter). Once that is the wire
format, every ceiling is per part of the chain — 280 characters on X, 500 on
Threads, four images or ten, one video — so the whole body measured against one
of them fails a thread that is fine and stays silent about the one post that is
not.

The first build answered that with a per-post editor: numbered rows, each its
own textarea and its own media, with `content` written back as a derived
summary. It worked and it was wrong. A thread is not a different kind of
document, it is a post that gets cut up on the way out, and turning the editor
into a list of inputs made it a different screen from every other post type for
a difference that belongs at the publish boundary. It also put the words in two
places — the items and the `content` written back from them — and a screen whose
two copies must be kept in step is a screen with a bug waiting in it.

Deriving the chain removes both problems: one copy of the words, and the same
screen every other post type gets.

**What it is not.** It is not the blank-line splitting the X preview card used
to draw. That was a guess about what the publisher would do, and the guess was
wrong twice over: for years nothing in the Go repo sent `threadItems`, so a
`thread` post published as one post with the whole body in it — and when the
splitting finally arrived it did not work that way either (see below). The
card's note said the publisher did the splitting; it never did, and that
sentence is gone.

**What the back end shipped, in two passes.** R1 (ogen#140) added
`posts.thread_segments` — an ordered `jsonb` array of `{content}` — plus
`post_attachments.segment_index`, `segmented` on the post-type rule, a `segment`
field on each validation error, and the `threadItems` mapping in the submit
path. It took *explicit* segments from the client and restamped `content` from
the first of them, which reversed which field was the truth: here `content` is
what the author typed, so saving a thread would have replaced the body with its
own first message and dropped every thread-unaware reader (calendar card, posts
table, search, versions, the assistant) to one message with it.

**R2 (ogen#144, merged 2026-09-10) inverted that**, and inverted it toward this
section rather than away from it. `content` is canonical; `thread_segments` is
derived server-side on every write; a client-sent array is ignored; and
`POST /api/posts/thread/preview` runs the same split and the same publish gate
without persisting, so the composer can show the outcome before saving.
`RootContent()` survives where it was always right — at submit time, for
Zernio's top-level `content` and the CON-129 dedupe key.

**Which moved the cut, and that is the part worth reading twice.** This client
used to own the splitting, and its rules were not the server's: it broke at
every blank line, and any horizontal rule was a divider. `SplitThread` takes a
CommonMark thematic break — three or more of a single `-`, `*` or `_` alone on
a line — and with no divider present it *packs* the body to the per-message
ceiling — preferring a paragraph
break, then a line break, then a sentence, then a word — rather than breaking at
every blank line. A short two-paragraph body is two messages under the old
client rule and **one segment** under the server's, which then fails the min-2
publish gate. So the local splitter was deleted rather than corrected: two
implementations of one cutting algorithm in two languages is the thing the
whole design exists to avoid, and the one that publishes should be the one that
is asked.

The cost is a round trip, and it is smaller than it looks: the preview is a pure
function of (body, platform), so it is cached per body forever and a keystroke
that lands back on a body already asked about answers from memory
(`useThreadPreview`).

**One thing R2 gave back: a message can be too long.** In manual mode the
ceiling is not applied at all — the author's breaks are obeyed exactly — so an
over-long message is reported (`max_content_chars` carrying a `segment`) instead
of being cut. Earlier drafts of this section promised the opposite, because the
splitter they described always cut to fit. Length verdicts now come off each
segment's own `errors` (CON-553), never from a count taken client-side — the
preview cards used to measure in the browser, and could disagree with the
Checks row about the same body until CON-556 took that count out.

**How.**

- **A divider is a real block, not a convention.** BlockNote parses `---` into
  a `divider` block, so the author sees the seam they typed as a line across the
  editor. That is why it is the primary rule: the split is visible in the
  document rather than inferred from whitespace. **And the serialisation broke
  it for three weeks.** BlockNote writes a divider back as `***` — its Markdown
  serialiser emits `mdast-util-to-markdown`'s default rule marker, and
  normalises a typed `---` to the same thing — while `SplitThread` read hyphens
  only. Confirmed against the live R2 build on 2026-09-16: `One\n\n---\n\nTwo`
  previewed as two segments, `One\n\n***\n\nTwo` as one, so *every* thread this
  client could produce was a single message with a literal `***` in it.
  ogen#156 widened `isRuleLine` to the CommonMark thematic break. **Normalising
  it here was refused, and stays refused** — it would re-add the delimiter
  opinion R2 removed, and `content` is the canonical stored body, so it would
  mean rewriting what the author typed.
- **A body with no divider is packed to the ceiling**, preferring a paragraph
  break, then a line break, then a sentence, then a word, never mid-word. It is
  *not* broken at every blank line — that was this client's old rule and it is
  gone. A body that already fits comes back as one segment, which is correct: a
  one-message body is not a thread.
- **Only one predicate about the split lives on this side.**
  `hasThreadBreaks` answers "did the author break this themselves", by the
  same test the server's `HasThreadBreaks` makes — a thematic break alone on a
  line, outside fenced code. It chooses which sentence the note under the
  editor prints (`splitRuleFor`), and since CON-556 it also sends a broken
  body under Auto to `thread` and flags one in a post that is not a thread,
  which the ready gate refuses. Being generous would describe a body as
  hand-broken when the server is about to cut it somewhere else, or turn a
  YAML example into a thread — so it mirrors the server exactly, and it is the
  only thing in this file allowed to have an opinion about delimiters.
- **A message the author made short is mentioned, never refused**
  (`runtPositions`), because a two-word sign-off is a real thing people write
  and the platforms take it. `SplitThread` drops *empty* chunks, so a stray
  divider costs nothing — but a divider with a typo's worth of text after it is
  a real segment, which is exactly the accident this catches.
- **A chain of one is a post, not an error.** The platforms have no
  one-message thread and the publish gate refuses one (`thread_segment_count`
  wants 2–25), so a post *pinned* to `thread` whose body never grew leaves draft
  with an ordinary slug — the same ladder walk Auto makes, chain rung barred
  (`demotedFrom`). An automatic post never had the problem: `thread` is the
  ladder's last rung, so a body that fits in one is claimed by `text-post` long
  before the walk reaches it. The checks bar says so as a `pass`, not a `fail`;
  a format changing under the author is only acceptable if they were told.
- **`lib/threadSequence.ts` owns what is left**, pure and tested, and one
  `planThread` call produces the whole chain: the server's messages with this
  post's files placed on them and their per-message media verdicts. The note
  under the editor, both preview cards and the pre-publish row read that one
  result, so the screen cannot disagree with itself about how many posts this
  is — and now cannot disagree with the publish gate either, since the messages
  and their length verdicts both came from it. Its splitting tests went to
  `split_test.go` with the algorithm; a copy kept here would have gone on
  passing against rules the publisher had stopped following.
- **Attachments stay post-level rows**, and carry `segment_index` (CON-284) —
  the column that replaced the map this feature used to keep in the tenant
  key/value store. The rule that makes it safe is unchanged, and **R2 made it
  the server's too**: *a file with no index rides the root.* A NULL
  `segment_index` on a thread now means message one rather than failing the
  gate, so uploading from the media card, from the assistant, or from an older
  client needs to know nothing about threads and the file still publishes — and
  it is what the X card always drew, where the lead post carries the media. An
  index naming a post that no longer exists rides the last one, where the reader
  last saw it; the clamp is the client's, because the server refuses an
  out-of-range index with a 422 rather than clamping it.
- **`segment_index` is written on its own**, by a presence-aware PATCH, never
  alongside `position`. The two are independent — `position` orders media
  *within* a message — so a reorder must not restate an assignment it was not
  asked to change. The server still answers 422 to a non-null index on a post
  that is not a `thread`, on the upload and the PATCH alike; R2 relaxed the
  other direction only. Demotion therefore writes nothing at all — the server
  clears the segments itself once the type stops being `thread` — and the
  indices are left in place: nothing reads them off an ordinary post, and
  leaving them is what brings the assignments back if the body grows a second
  message again.
- **The media card is where a file's post is chosen**, because it is where the
  files are. Each thumbnail carries one picker naming the post it rides; the
  card's total cap is dropped for a thread, since `policy.max` is what *one*
  post takes and a five-post thread holds five times it.
- **`content` is never rewritten.** The body is what the author typed, and
  everything downstream — the calendar, the posts table, search, the assistant —
  keeps reading exactly the field it already reads. This is the largest
  behavioural difference from the first build, and the reason the flag now
  changes nothing outside its own screen.
- **`thread_segments` is not sent at all.** Under R1 it had to be *round-tripped*
  in `postToPayload` — the server defaulted it away on silence, so a calendar
  drag or an unschedule would have flattened a thread by omitting a field it
  knew nothing about. R2 retired both the field and the hazard: a write carrying
  it is ignored, and the body those callers *do* carry is now the whole of the
  thread. It is absent from `PostPayload` for the plainest reason available —
  sending it would change nothing.
- **Whether a type chains is the server's answer**, off the rule's `segmented`
  (`publishesAsChain`). The client used to keep a hard-coded set of Zernio ids,
  which is precisely what went stale the moment the server taught Threads the
  slug. The rule that says `segmented` is the same one carrying the per-message
  `max_content_chars`, so the two can never drift apart.
- **The post type was gated on its dictionary entry while it was flagged.**
  `PlatformPostType.flag` withheld `thread` on both networks from 2026-09-16
  until the flag came out on 2026-09-18; it is offered wherever the publisher
  declares the slug now. Withdrawing it had renamed nothing —
  `getPostTypeLabel` reads the whole dictionary, so an existing thread post
  kept its label; only the picker stopped offering the slug. There was briefly a second gate — `aheadOfPublishers`,
  which let the flag stand in while `supportedPlatforms` listed `thread` for
  `twitter` only. CON-284 added the word, so the honest intersection works again
  and the stand-in is gone with the gap it covered.

**The live run, and what it cost.** 2026-09-16, against the deployed R2 build.
The preview endpoint itself behaved exactly as specified; what came out wrong
was the editor's `***`, which no contract had ever written down. A second
finding came off the same pass: **`char_count` measured the raw Markdown**, so
`[Ogen](https://getogen.com)` spent 27 of X's 280 and `## Title` spent 8 for
five visible characters — and the auto-split packed by those same counts, so it
cut *inside* a markup run (`**` + 280 `a`s + `**` came back as a 280-character
message with the bold never closed and a second reading `aa**`, both passing the
gate).

ogen#156 fixed both, merged the same day. `isRuleLine` widened to the CommonMark
thematic break, and `platforms.VisibleLen` — a Go port of this app's
`markdownToSocialText` — now backs the preview's `char_count`, the split's fit
checks and `validateThread` alike, so the number the composer shows is the
number the gate enforces. The flag came out on 2026-09-18. The general
(non-thread) `max_content_chars` path still counts raw Markdown, which is a
wider question than this feature and stays on CON-284.

**Still unexercised**: `segment_index` on the upload and its PATCH, and the
preview endpoint under a fast typist. Start the next pass there.

**Hardened for beta** (CON-556, against CON-553's API). Four gaps a tester would
have hit, none of them needing the new editor design:

- **The composer could wait for good.** A failed preview request was never
  read, so "Working out how this breaks…" and "Checking…" stayed up, and a
  failure after an earlier answer showed that answer as current. The plan now
  carries a `state` — pending, error, empty, no platform — and an `outdated`
  flag; each has its own sentence in the note, the Checks row and the preview
  (skeleton rows while pending), and the failure offers a Retry.
  `useThreadPreview` keeps the last real answer itself, because a failed query
  drops `keepPreviousData`'s placeholder.
- **Two answers to "too long".** The cards measured in the browser while the
  Checks row read the gate; now every surface reads the segment's own
  `errors`, and the client splitter in `lib/socialText` that the X card's
  pre-flag fallback used is gone.
- **The cap was a copy.** `MAX_THREAD_POSTS` is gone; the cap is the answer's
  `max_segments`, or the `thread` rule's before there is an answer.
- **Dividers vanished on a single post.** Auto ignored them, so a short broken
  body resolved to a text post and published with its breaks stripped. Now a
  divider sends Auto to `thread`, and a pinned single post with one fails its
  Checks row and its transition, as the server's gate does.

**Drawn as a thread** (CON-557, concepts A and P1 of the beta review, with
P2's "In the feed" view). The editor stays one BlockNote surface and the body
one Markdown string; what changed is what is drawn over it.

- **Seams are decorations, not a divider block of our own.** The quality marks
  had already shown the way (`quality/highlightPlugin`): a decoration is not in
  the document, so it never reaches the saved Markdown, never dirties the post
  and never enters undo. A custom divider block would have needed a schema
  change and its own serialiser, for a label.
- **A seam is found by text, not by offset.** CON-553 gives each post's span
  in code points over the Markdown the server was sent. That is the editor's
  own serialisation only for a body the editor saved; an assistant-written or
  generated body is in its own dialect until the next save, and per-block
  serialisation does not even add up to the whole (a numbered item reads
  "1. b" alone and "2. b" in its list). So `lib/threadSeams` looks for each
  post's opening words in the editor's text, in order — the method the quality
  marks use — and the server still decides how many posts there are, why each
  ends and what is wrong with it. A post that cannot be found gets no seam
  rather than a guessed one.
- **Seams move with the text and are looked for again only per answer.** An
  edit maps them through the transaction; a new answer, a changed label or the
  answer going stale re-locates them. Stale seams are dimmed.
- **"Break here myself" is one transaction.** Mid-paragraph it splits the
  block and inserts the divider between the halves in ProseMirror, not through
  BlockNote's block API: the halves of a split share an id until BlockNote
  mends it, so "insert before this block" cannot tell them apart.
- **A drop on a post is the post's.** On a thread the plugin takes a file
  drop ahead of BlockNote's own image handling and reports the post it landed
  on; the page uploads it with that `segment_index` through `uploadToPost`, the
  checks the media card's drop runs.

**Written as a thread** (CON-584, concept B1 — it replaced CON-557's seams,
which were concept A). The beta editor is one writing surface with every post
numbered down a thread line, and under each post its pictures, its count
against the limit, its actions and its problem. Still decorations over the one
Markdown body (`posts/editor/threadLinePlugin`), still found by text — only
what is drawn, and what the author can do from it, changed.

- **Posts the server has not counted are drawn too.** The author's dividers
  are read off the document itself: a stretch between two of them with no
  server post found in it is a post of its own — empty (one just added), or
  waiting for an answer. Numbering is by what is drawn, so a new post is
  numbered the moment it is added; the server's index (`segment_index`) is
  kept separately for files and the preview.
- **Every control is one transaction over the body** (`posts/editor/
  threadEdits`): add a post (a divider and an empty paragraph), move one up or
  down (two stretches swapped, the dividers between them staying put), merge
  (the divider between two stretches removed), split after the last sentence
  that fits, and keep a length break. Only a post that is a stretch of its own
  moves or merges: one the server cut from a longer stretch has no edges of
  the author's to move.
- **A move or a merge says where its posts now are** (`placeMeta`): mapping
  positions through a replaced range would pile them at its edge.
- **Files follow their post's words, not its number** (`sequence/threadFiles`).
  A file is stored against an index, and a move, a merge, a post added or
  split off above it — or the undo of any of them — renumbers the posts.
  Rewriting indexes at the moment of the edit could not keep up: two edits
  before the server answered, or one undone, left files on the wrong post. So
  each file remembers the opening words of its post, and every fresh split
  puts it back on the post that opens with them (or, after a merge, contains
  them). It is written only on a post the server holds as a `thread` and only
  when nothing is saving: the server refuses a `segment_index` anywhere else.
  A file moved by hand with the media card's picker takes its new post as its
  home. A file dropped on a post the server has not counted yet is refused
  with a toast, not lost.
- **Ogen never cuts a post the author can see.** Over the limit, a post is
  offered "Split after …" at its last full sentence that fits, counted on the
  editor's text; the server's verdict is what says it is over. A break the
  server made for length is offered as one to keep, dashed.
- **The note under the editor became the summary beside the title**
  (`ThreadSummary`), with the same states (pending, failed with a Retry, no
  body, no platform, outdated): the posts are numbered where they are written,
  so what is left to report is the total and the rule.
- **The gutter is the line's.** BlockNote's side menu is off on a thread — its
  drag handle sat where the numbers are, and the line's own controls add and
  move posts. The current post is marked only while the editor has focus.

**Where.** `lib/threadSequence.ts` (+ test), `hooks/useThreadPreview.ts`,
`previewThread` in `services/api/posts.ts`, `lib/postTypeAuto.ts`
(`demotedFrom`), the `plan` and `demotedType` in `hooks/usePostMedia.ts`,
`setAttachmentSegment` in `services/api/attachments.ts`,
`components/posts/sequence/ThreadSummary.tsx`, the `thread` branch in
`PostMediaCard`, the `sequence` branch in `lib/postValidation.ts`,
`TwitterPreview` / `ThreadsPreview` / `PostPreviewPanel`, and the `thread`
entries in `lib/platformDictionary.ts`.

## The post picks its own type, and the empty slug is how it says so {#auto-post-type}

**Decision.** *Auto* is the default post type, and it is the empty
`platform_post_type` a post is **already** created with. While a post is
automatic the format is derived on every render from the body and the
attachments (`lib/postTypeAuto`); the slug is written to the record only when
the post is committed. On since 2026-09-18; the `post-type-auto` flag came out
with its off-branch on 2026-09-28.

**Why.** Choosing between "Text post" and "Image post" is the first thing the
editor asks and the last thing an author has an opinion about. Those are not
two things somebody sets out to write — they are what a post already *is* once
the words and the files are there. Attaching a picture to a text post and then
being told the post type is wrong is the app asking the user to restate
something it can see.

**Why no new storage.** `useAddPost` creates a post with a campaign and a date
and nothing else, so every post starts life at `platform_post_type: ''`. That
state already existed and already meant "nobody has chosen"; the only change is
reading it as an intention rather than as an omission. Nothing waits on the back
end — no column, no key/value row, no endpoint.

Two consequences follow from storing nothing, and both are deliberate:

- **The resolution is written down only when it has to be, and `draft` is where
  it has to be.** A draft holds the empty slug for its whole life; the record
  gains a concrete type on the way out. The pin rides `changeDoc`, one
  synchronous write into the same pending edit the transition flushes first: no
  extra round trip, and no window where the record and the request disagree
  about what the post is.
- **Pinning is one-way.** Reopen a post to draft and it keeps the slug it
  resolved to, because there is nowhere to record that it used to be automatic.
  Choosing *Auto* again sets the empty slug back. A stored bit would survive
  that, and it would cost the column this design does without.

**Where the boundary is, and why it isn't a judgement call.** The first cut of
this drew the line at *committing* the post — scheduled or marked published,
which is also when CON-251 locks the content, so nothing afterwards could move
the answer. That reasoning is sound and the line was in the wrong place. The
server's `requirePlatformIfNotDraft` (`src/handlers/posts.go`) refuses a PUT
carrying an empty `platform_post_type` under **every** status but `draft`, so an
automatic post that got as far as `ready_for_publish` could not be saved again at
all — not the transition, and not the next keystroke's autosave.

Two things came out of that, and both read the same predicate,
`canBeAutomatic(status)`, from opposite ends:

- **Every edge out of `draft` pins**, not a list of the final ones. The
  manual-publish SCHEDULE is the one that proved it: unlike its auto-publish
  twin it is a plain status PUT rather than the schedule endpoint (see
  [Scheduling](#schedule-endpoint)), so a pin list written in terms of
  "scheduling" missed it entirely and the request went out with no type on it.
- **The picker offers the empty slug only to a draft.** Auto is not in the menu
  once the post is out. The *Deselect post type* row that predated Auto is gone
  altogether: it wrote the same empty slug, and on any non-draft post it had
  always failed the same way, quietly.

**The ladder.** `text-post → image-post → carousel → video → reel → short →
thread`, least demanding first, so the winner is the *loosest* type the post
already satisfies and escalation falls out of the same walk. `video` precedes
the short forms because that is the plain reading of "there is a video here"; a
platform offering only `reel` or `short` reaches them because the rung above was
never a candidate. Candidates are what the **campaign** enables, so Auto can
only ever land on a format the picker itself would have offered.

**What it will not choose.** Story, Article and Link post are editorial
decisions the content cannot imply, and a `whitelist_only` type has no rule to
test — "it fits" would mean "we have no idea", which is the one answer Auto must
not give. All of them stay in the picker and pin the post when chosen.

**A chain is an answer only where it really chains.** `thread` is a rung where
the platform's rule says `segmented` — the server's own mark for a type that
publishes as an ordered list of messages (see [above](#thread-sequence)). That
one field replaced both halves of the old test: a hard-coded list of
chain-capable networks here, and the `thread-sequence` flag that said whether
this build had released the chain at all. Where a network does not chain, a
three-thousand-character post reports "too long", which is right, because
nothing is splitting it. Choosing `thread` by hand is untouched.

**And the ladder runs backwards too.** A post *pinned* to `thread` whose body
comes to a single message publishes as an ordinary post, so `demotedFrom` walks
the same rungs with the chain barred to find which one. Only a pinned post needs
it — `thread` is the ladder's last rung, so an automatic post with a body that
fits in one was claimed by `text-post` long before the walk got there.

**When nothing fits** the checks bar says which wall was hit — too long (with
the longest ceiling any candidate would have taken), the wrong kind of file, too
many files, or a campaign enabling no automatic format — never "pick a post
type", which is the one thing the author did not do wrong. That row is built in
the route rather than in `evaluatePost`, which never sees the ladder; it is the
same arrangement the thread row uses.

**Checked against the server before it went on** (`ogen` `origin/main`,
2026-09-18), because the ladder is a claim about the Go read off its source:

- **The rules are not seeded.** `postTypeRules` in
  `domain/platforms/post_types.go` is a hard-coded table keyed by slug, projected
  onto the wire by `ResolvePostTypeRules`, so `allowed_kinds`, `min_` and
  `max_attachments` cannot be "seeded loosely". What *is* per-platform is which
  slugs are offered and the constraint blocks the sentinels resolve against.
  `max_content_chars` never arrives as `0`: unbounded is `null` on the wire.
- **`fits` mirrors `ValidatePostType` with one rule left out.**
  `requires_video_title` (CON-148) binds YouTube alone, whose only types —
  `video` and `short` — are both video-kind and both bound by it, so no choice
  Auto makes avoids it and modelling it would change no answer. If a platform
  ever offers a titled video type beside an untitled non-video one, that is the
  line to add. `max_title_chars` is out for the same reason: it fails every
  candidate equally.
- **`requires_content` is an exact mirror**, though the two sources don't look
  it: the server trims before testing for empty and the character ceiling does
  not, but both flatteners end in a trim, so `shape.chars === 0` answers the same
  question. Tested on this side.

**Two things to watch.** `text-post` is the rung everything rests on, and
CON-206 plans to merge it into `image-post` with `min_attachments: 0` — that
doesn't break Auto (the walk stops one rung earlier) but it changes what every
post resolves to, so test the two together. And the chain rung arrived in the
same window as Auto itself, so neither has been watched choosing against the
other on a live network.

**Where.** `lib/postTypeAuto.ts` (+ test), `hooks/useCampaignPostTypes.ts`, the
resolution in `hooks/usePostMedia.ts`, the *Auto* entry in
`quickBar/ChannelPickers.tsx`, the pin and the unfit row in the post route,
`hasVisibleProblem` in `lib/postValidation.ts`, and `PostCard`'s label.

## A brand binding is four ids, resolved and never copied {#brand-binding}

**Decision.** What voice a post is written in is **not stored on the post**. Four
nullable ids are — `brand_voice_id` and `brand_audience_id` on the campaign and
the same pair on the post (CON-245) — and the answer is *resolved* from them on
every read: post → campaign → the library's default voice for a voice, and post
→ campaign → nothing for an audience. `components/brand/binding.ts` is the whole
walk, and it exists to mirror `brandresolve` on the server.

**Why the server's walk is the authority.** The generation flows obey
`brandresolve`, not us. A screen that named a voice the generator would not have
used is worse than a screen that says nothing, because it is confidently wrong
about the one question the feature exists to answer. So when the two disagree,
this one is the bug. The asymmetry in the walks is the clearest example: an
audience deliberately has **no** library step, even though "no audience means
generating for nobody" is a decent argument, because a default collapses a choice
whose answer is genuinely different per campaign. That case is CON-263's to make,
on the server, and the client's job is to follow.

**Why the client is narrower than the design doc.** `docs/brand-materials.md` §8
describes a *cast* of voices per campaign, a local delta on every reference, and
a staleness read that offers to regenerate. The client modelled all three for a
while and the server shipped none of them: CON-245 §4 locked v1 to a single
campaign voice, and §13 lists the delta and the snapshot column as deferred. What
that produced was a campaign settings card offering a multi-select whose extra
entries no generator would ever read, and a post section offering a "this voice
has changed" note computed from a timestamp comparison the server does not make
— which is precisely the *material nothing reads* failure CON-226 §9 names, built
by us. Narrowing to the four columns is not a downgrade of the design; it is the
client saying only what is true. The richer model comes back when the columns do.

**Why the refs are presence-aware, and what follows.** All four are read
presence-aware on their PUTs: omitted leaves the stored value alone, present
replaces, `null` clears. That is what lets `campaignToPayload` and
`postToPayload` — both whole-resource builders that otherwise have to name every
field or the server defaults it away — deliberately *not* carry them. Restating a
ref means an autosave writes back whichever binding the record held when it was
fetched, over a choice made in the picker since; the same race CON-233 fixed for
the asset sets, fixed the same way. A campaign's binding is therefore written by
passing an override to `campaignToPayload`, and a post's by `setPostBrand`
against `PUT /api/posts/:id/brand`, a targeted sub-action that touches the two
columns and nothing else.

**Why the lock does not reach it.** `setPostBrand` works on a `scheduled` or
`published` post, alone among the post's controls. CON-251 freezes what would
diverge from the copy that has already left Ogen — body, media, sources — and a
binding is not one of those: it is an input to the *next* generation, so setting
it on a published post is how somebody says *write the next one like this*. The
server agrees, and runs no publish gate on that endpoint.

**Where.** `components/brand/{binding,types}.ts` (+ tests),
`components/brand/{CampaignBrandCard,PostBrandSection}.tsx`,
`hooks/useBrand.ts` (`useSetPostBrand`), `services/api/posts.ts`
(`setPostBrand`), `lib/campaignPayload.ts`, and the `brand.binding.*` catalogue
entries — the two pickers are converted, the eleven library screens are not.

## An idea is a question, and triage is the list rather than a board {#ideas-triage}

**Decision.** Ideas (shipped, unflagged) is a backlog with one capture field, three
verdicts given on the row itself, and four counts to switch piles by. It is
deliberately **not** a kanban board, which is what the module was first
imagined as — and, after one pass, deliberately not a separate answering mode
either.

**Why not a board.** A kanban is a good picture of *work in flight*: a handful
of cards, each in a stage, moved left to right as somebody does something to
them. An idea backlog is neither. It is one undifferentiated pile that has to
be free to add to, and that occasionally gets *answered* — and those two halves
pull in opposite directions. Capture wants no structure at all; triage wants
one idea at a time and nothing else on screen. A board splits the difference
badly in both directions: the undecided column grows to two hundred cards
nobody scrolls, and every single decision costs a find, a grab, an aim and a
drop — four acts of precision to say a word. So the piles survive as counts you
switch between, and the decision is a click on the row it is about.

**Three verdicts, not two.** *Yes*, *not now*, *no*. Two would force every
"good, but not this quarter" into one of the other piles, and both are lies:
under *yes* it pollutes the list of things actually being made, under *no* a
good idea is thrown away for its timing.

**`later` carries a date, and that is the whole point of it.** A maybe-pile
with no wake-up is an archive people feel better about, and the reason this
module exists at all is that thoughts do not survive the week they were had in.
So a postponement names the day it returns, and on that day the idea is back in
the inbox to be asked again. Two consequences worth stating because both are
easy to get wrong:

- **Waking is derived, never stored.** A woken idea is still `later` in the
  database; "back in the inbox" is `remind_at <= now`, read at query time. The
  alternative needs a sweep, which makes an idea's return depend on a job
  having run rather than on the date somebody gave it.
- **Every other verdict clears `remind_at`.** Postpone to next month, archive
  this afternoon, and a surviving wake-up pulls the idea back out of the
  archive on a day nobody chose. `lib/ideas.decideIdea` does it on the client
  and the verdict endpoint refuses a `remind_at` on anything but `later`,
  because the client agreeing about it is not the same as the store agreeing.
  `services/api/ideas.test.ts` pins what the client sends.

**Every decision is reversible, and that is what makes the speed safe.** Triage
is only fast if a wrong answer costs nothing, so `no` archives rather than
deletes and a decided row carries its undo beside it — in the pile it landed
in, where somebody who has just mis-clicked is looking. Deletion exists, is
final, and is reachable only from an opened row. Answering a dozen ideas
quickly and destroying one are not gestures that belong a pixel apart.

**The counts always sum to the list.** Undecided / yes / later / no, each idea
in exactly one, which is why a woken postponement counts as undecided and not
also as later. Tabs whose figures do not add up are a screen people stop
trusting long before they report it.

**The rail carries one of those four, and it is the undecided one.** The
sidebar's Ideas row shows what is still a question — its own component
(`IdeasSidebarItem`) for the same reason the Inbox row has one: the figure
costs a query. Since CON-388 that query is the server's own count of the
undecided pile (`pile=waiting&limit=1`), never the whole list counted here. The
backlog's *size* is deliberately not what is drawn there. A backlog is meant to
be long — that is the difference between this module and the Inbox above it —
so a total would only ever climb and would never be a reason to click, where
the unanswered falls as people triage and reaches zero when the pile has been
answered. It counts a woken postponement, because the piles have to agree: a
rail saying three over a screen showing four is the same broken arithmetic one
surface further out.

It is the workspace's figure and it stays at level 0. Going into a campaign
narrows the rail to that campaign's sections, and none of them carries a count
— the drill-down's glyph has no room for one, and a per-campaign query mounted
by the rail would be a request per campaign anybody visits, for a number the
Ideas page itself states the moment it opens.

**And not a separate triage mode either — that was the first draft, and it did
not earn its keep.** It was a full-screen session: the undecided queue taken as
a snapshot, one idea at a time in a large typeface, answered with `y`/`l`/`n`,
`u` to take the last one back, a counter going down. It reads well as a
description and it was the wrong shape, because **the decision was never the
slow part.** Reading the line is, and the line is already legible in the list.
What the mode actually added was a place to go and come back from, a second set
of controls to keep in step with the row's, a snapshot that could disagree with
what was on screen while somebody else captured into it, and five single-letter
claims on the app's keyboard — for a screen most people would open a handful of
times a month. Cut, along with the `y`/`l`/`n`/`u`/`Escape` entries that had
been added to the app's key list; none of them is in `lib/shortcuts.ts` today.

What survives the cut is the argument it was making. Triage still must not cost
a drag — it costs a click, on the row, in the pile you are already looking at.
The module gets faster from here by making the *list* better (what is in the
undecided pile, in what order, how much of the idea you can read without
opening it), never by adding a second place to be.

**One component, both levels.** The campaign's Ideas page is `IdeasSurface`
with `campaignId` set — the same rows scoped (`scope_campaign`), and captures
made there filed to that campaign. An idea moved onto a campaign keeps the
verdict and the history it already had instead of becoming a second row
somewhere else.

**The list is the server's answer to the address (CON-388/389).** Ideas pile up
with every analysed document, so the page stopped loading the whole backlog and
piling it here: `GET /api/ideas` filters, counts the piles within the filter,
groups and pages, and the page's search params are the endpoint's own
(`lib/ideaFilter`). The narrowing is the Assets list's — one `FilterPills`
over a per-list model and vocabulary (`lib/smartFilter`), so the two lists
cannot drift — with one difference, since closed by CON-392: the pile, the sort and the grouping are in
the address too, because a **smart group** is that address saved
(`/api/saved-views`, a resource for any list, which drops the pile itself).
The piles stay tabs rather than a filter field: the verdict is where you are.
An opened idea that an answer moves out of the pile stays where it was until
it is closed, as on the asset page.

**The page is the Assets page's frame.** The list runs the full width on
white in a scroller of its own, so its group bands stay pinned; it is grouped
by date added unless told not to (`group=none`), as Assets is. A row is the
Assets row's grid — a box, the slot, the text capped at a readable measure,
the campaign in a column of its own on a wide list — and the smart groups are
one dropdown on the filter's line rather than a panel beside the list, which
a narrow column could not afford. Select all sits at the start of the piles'
line, over the rows' boxes, since it takes the pile that line names.

**Analysed and written ideas are told apart by the row's first slot**: the fit
score for an analysed idea, the writer for a written one — no badge. An
analysed idea's words are read-only, on the server too (409
`idea_read_only`), because its score was given to them; only its campaign
moves. Bulk delete asks first, always, and goes 500 to a request; select-all
is `ids_only`, capped at 5,000.

**Backed by `/api/ideas` (CON-315).** The contract was written out in
`services/api/ideas.ts` first and answered by a `localStorage` stub, a plain
module rather than MSW per the rule above. The server was then built to that
contract, and the stub was deleted when the endpoints were wired. The stub was
why the flag stayed off: it was per browser, so the shared backlog this module
is about was shared with nobody. It seeded **nothing**, because an idea is a
person's own sentence, and that still holds: a new workspace's list is empty.

**What a *yes* leads to is the open half.** Today: an accepted idea can be
filed onto a campaign, and that is all. Promotion — an idea becoming a post or
a brief — wants `POST /api/ideas/:id/promote` rather than the client creating
the post and hoping the link survives. CON-315 lists it as future work.

**Where.** `lib/ideas.ts`, `lib/ideaFilter.ts`, `lib/ideaSource.ts`,
`lib/smartFilter.ts` (+ tests), `services/api/ideas.ts` and
`services/api/savedViews.ts` (+ test), `hooks/useIdeaList.ts`,
`hooks/useSavedViews.ts`, `components/smartFilter/*`, `components/ideas/*` (the card's parts in `card/`,
the list, filter and groups in `query/`, the rail's row), its wiring in
`components/layout/nav/WorkspaceLevel.tsx`, the two `ideas` routes, and the
`ideas.*` catalogue entries in both languages.

## A quality score's staleness is the server's call {#quality-staleness}

_(CON-438 backend, CON-439 UI.)_ The panel used to decide for itself whether a
stored score still described the post, by comparing the post's `updated_at`
with the evaluation's. It was cheap and it was wrong in both directions:
rescheduling a post bumped `updated_at` without touching a word the model
reads, and a brief edit — which changes what the model reads — never touched
the post at all.

`GET /api/posts/:id/assessment` now answers it: the server renders the prompt
the next run would use, compares its fingerprints with the stored ones, and
returns `stale` with a `stale_reason` of `content`, `context` or `both`. The
two reasons are worded apart in the UI because they behave apart — a content
change is re-scored automatically at the next lifecycle checkpoint, a context
change never is, so the badge's **Re-assess** is the only way to clear it.

The cost is that the answer is only as fresh as the read, and the read lives in
its own namespace (`postAssessmentKey`) precisely so that autosave doesn't
refetch it. `usePostAssessment` takes the live post's `updated_at` and asks
again on the **first** save after a current score — the one edit that can turn
current into outdated. Once the read says stale, later edits can't make it more
so and nothing is refetched until a run lands. A plan change refetches every
assessment too, because each read carries the post's run allowance
(`runs_used` / `runs_limit`), which the plan sets.

Automatic runs are announced on the post's topic (`assessment.started`) and
tracked in `autoAssessmentStore`. The stream is at-most-once, so a start can
lose its ending: a run is forgotten after three minutes, and a reconnect
forgets them all.

## Two form systems, on purpose

**Decision.** Auth forms use the minimal `useFormValidation` hook + plain
inputs; feature forms use full react-hook-form + the `ui/form.tsx` shadcn
abstraction with autosave.

**Why.** Auth forms are simple, submit-once, and need live password-rule
feedback — the heavyweight abstraction buys nothing there. Feature forms need
accessibility wiring (`aria-describedby`/`aria-invalid`), field-level control,
and autosave. Pick per the form's needs; don't unify them reflexively.

**Where.** `hooks/useFormValidation.ts` + `lib/auth-validation.ts` (whose
schemas are `t`-taking factories — see [i18n](#i18n)) vs `components/ui/form.tsx`
+ the `components/forms/*` feature forms.

## Routing conventions that look like accidents but aren't

- **`page.tsx` is ignored by the router** (`routeFileIgnorePattern`). The
  `index.tsx` (routing) / `page.tsx` (presentation) split is intentional — don't
  put `createFileRoute` in a `page.tsx`.
- **Trailing-underscore segments** (`$campaignId_`, `foundation_`) escape the
  parent layout so a child can render fullscreen. Removing the underscore
  re-nests it under the tab bar.
- **Auth is guarded only at the root**, not on `_authenticated`. Adding a
  per-layout guard would duplicate (and could diverge from) the root logic.

**Where.** `vite.config.ts` router plugin, `routes/__root.tsx`,
`routes/_authenticated.tsx`.

## Styling is CSS-first (Tailwind v4)

**Decision.** No `tailwind.config.js`; the theme, palette, and semantic tokens
live entirely in `src/index.css` via `@theme inline`. Z-index is centralized in
`config/zIndex.ts` and applied through inline `style`, not `z-[…]` classes.

**Why.** Tailwind v4's CSS-first model; a single styling source of truth. The
inline-`zIndex` rule exists because Tailwind's JIT can't compile a templated
`z-${…}` class.

## One type scale, and three named sizes outside it {#type-scale}

**Decision.** Text is `text-sm` (14/20) when it is read — a row's name, a
paragraph, a field's value — and `text-xs` (12/16) when it is glanced at: a
row's meta, a count, a caption, a small heading, a tag. Colour usually says
which: secondary or primary text is read, tertiary text is glanced at.
Headings and figures above that use the stock steps (`text-base` to
`text-4xl`) and `text-display`. Three sizes are named in `src/index.css`,
each for one job:

- `text-control` (13/16): the words on a control — a button, a tab, a
  field's label, a dropdown button, a chip, a toggle in a bar — and a table's
  cells (`.table-text`). That includes a button built by hand (the bar's
  Help and Work with Ogen) and the list head's Filter, Views, Group and Sort.
  A row is not a control: the rail's rows and a menu's items stay at 14, the
  chrome's own rule (`Button`'s `menu` variant).
- `text-mark` (10px): a letter or figure drawn inside a fixed-size mark — an
  initial in a 24px square, a count on an icon, a chart's tick. Never words.
- `text-figure` (44px): the one big number a card is about (a price, a
  score).

No size is written by hand (`text-[13px]`). The exceptions are the platform
previews (`posts/preview/`), which copy each network's own type, and the
status footer's 140px watermark.

**Why.** By 2026-11 the app held ~330 hand-set sizes in ten values (12.5px
and 13px alone were 233), so two screens could say the same kind of thing a
pixel apart. Controls kept 13px as their own size rather than joining 12 or
14: a button label reads as a control, not as a row's text or its meta.
Each new size is also listed in `lib/styles.ts`, or `cn()` files it as a
colour and drops it beside one.

## Centralized credentials & the SaaS multi-tenancy transition

**Decision.** Ogen is moving to multi-tenant SaaS with **naive pooled
multi-tenancy** (CON-97): a shared DB, `tenant_id` on every tenant-owned row, and
central fail-closed scoping on the API. Third-party credentials — **Claude,
Zernio, and object storage** — are the deliberate exception: **one Ogen-wide,
KEK-encrypted set, encapsulated in the API and shared by all tenants** (CON-97
§10.3, CON-99). Tenants never see or configure them.

**Front-end consequences.**

- This client has **no key-management surface**: the former Instance Settings
  → API Keys UI (`ApiKeysSection` + `useSecrets` + `services/api/secrets`) was
  **removed** (2026-07) once keys became platform-managed. Don't reintroduce
  per-tenant key config.
- **Account connection stays** and is **per-tenant**: each tenant has its own
  Zernio profile (`Ogen #{tenant_id}`) over the shared key (CON-102, CON-100).
  `ConnectPlatformsSection` runs the in-app connect flow (connect link → new
  tab → poll until the sync mirrors the account); `PlatformsSection` shows
  connected platforms with status. Both sit on `useZernio`.
- **Tenant isolation is server-enforced**, not a front-end concern: the API scopes
  every read/write, job, and SSE stream by the session's tenant. The UI never
  sends `tenant_id`; the tenant object it holds (from `GET /api/current_user`,
  shown in the sidebar and Workspace Settings) is display data only.

**Where.** `src/components/workspace-settings/{WorkspaceSection,PlatformsSection,ConnectPlatformsSection}.tsx`,
`hooks/{useTenant,useZernio}.ts`, `services/api/{tenants,zernio}.ts`. See
[`product.md`](./product.md#direction--current-priorities) and
[`onboarding.md`](./onboarding.md).

## Keyboard shortcuts: plain keys, one table, one rule (CON-582) {#keyboard-shortcuts}

**Ogen binds no ⌘ or Ctrl shortcut.** The first set (CON-394) kept shadcn's
⌘B on the sidebar beside `[`, and it had no rule at all for when to stay
quiet: in the post body ⌘B made the text bold *and* collapsed the menu with
one press. ⌘ / Ctrl + a letter belongs to the editor (bold, italic, link) and
to the browser, and an app that takes one of them takes it from someone who
was already using it. Plain keys are the app's, and they only fire when
nothing is being typed.

**One table, so the sheet can't lie.** Shortcuts had been declared in three
places — `useAppShortcuts`' switch, `useHotkeys`' bindings and the filter's own
listener — with four different rules for staying quiet and a cheat sheet
written by hand beside them. `lib/shortcuts.ts` is now the only declaration;
the listener, the sheet and the tests read it, and a screen supplies only the
handler. The scope order (dialog, list, screen, app) replaced "mount one screen
at a time", which held only until the first list sat on a screen with keys.

**The list cursor is focus, and its keys press the list's own controls.** A
cursor held in state would need every list to render it and every list's
selection to be lifted into the hook. Focus is already drawn, read by screen
readers and owned by one element; and clicking the row's own box — with Shift,
for the range — means each list keeps the selection rules it already has. The
pointer shares the cursor (Linear's behaviour) but never takes focus, so
hovering a list while typing elsewhere moves nothing.

**One switch turns the one-key shortcuts off** (WCAG 2.1.4): `j`, `k` and `x`
tripled the single-letter keys, and a screen reader's quick keys or a voice
command can press them without meaning to.

## Known gaps (intentional to flag, not yet resolved)

- **No invite-teammate UI** — `users.register()` (`POST /api/users`) is the
  ready building block; real invitations (email loop) await backend support
  (CON-26).
- **Dark mode** is scaffolded (`.dark` block) but effectively empty.
- **Content-Bank images have no thumbnail.** An image is a first-class asset now
  (CON-246): it uploads through the same endpoint as `.md` and `.pdf`, stores as
  `IMG`, and opens on its own screen — see [below](#asset-opening). What the
  server does not do yet is render a smaller copy, so the list's preview cell
  draws the full file scaled into 40px. `thumbnail_url` is already preferred
  everywhere it could appear, so the day that job exists nothing on the client
  changes. A bank image now reaches a post as a real `post_attachments` row
  (CON-290) — copied and EXIF-stripped server-side, carrying the asset's alt
  text — which is what that alt text was being collected for. AI image *generation* is planned but **secondary** (CON-105/88/83).
