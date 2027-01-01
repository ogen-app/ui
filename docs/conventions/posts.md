# Posts

Conventions for the post editor, scheduling, platforms, post types, sources, first comments, planned posts and threads. Moved out of the root `CLAUDE.md` so it
loads only when needed — read this before changing the code it covers, and
keep it accurate when these rules change.

- **The post editor autosaves through the Query cache** (`usePost.changeDoc`,
  600ms debounce, generation-counter guarded, flush-on-unmount). Campaign forms
  autosave similarly. Prefer these patterns over new local edit stores.

- **Unscheduling a post is a `cancel`, not a status `PUT`** — see
  `lib/postStatusMachine.ts` and `docs/technical-decisions.md#cancel-vs-transition`.
  Getting this wrong can publish a post the user thought was cancelled.

- **Scheduling a post is a `schedule`, not a status `PUT`** — it goes through
  `POST /api/posts/:id/schedule` (server validates the date and routes
  auto/manual); the PUT path skips date validation. `scheduled_at` is locked
  while `scheduled`/`published` (`canEditScheduledAt`). See
  `docs/technical-decisions.md#schedule-endpoint`.

- **A platform is identified by `zernio_id`, never by its sqid** (CON-292). The
  catalogue is the operator's now — rows are added and enabled in Harbor, and a
  sqid is minted there, so it cannot be known at build time and nothing is filed
  under it. It addresses a *row*; `zernio_id` names a *network*, and every table
  we own is keyed by it: `lib/platformDictionary`, `lib/platformMedia`,
  `PLATFORM_FOLDS`, the preview's `RENDERERS`, the auto-publish allowlist,
  `supportsSequence`. Code holding a sqid — `post.platform_id`, a campaign's
  `target_platforms[].id`, an analytics key — translates through
  **`usePlatformCatalog().resolve`**, which takes either; that hook is the only
  place the two meet, and it is a hook because the translation needs the fetched
  list. **The dictionary is a gate, not a fallback**: `buildPlatformViews` drops
  a row this build ships no support for (and says so in dev), because a network
  with no mark, no preview, no fold and no media rules is broken in five places
  rather than merely plain. So support ships first and the operator's toggle
  comes after — that is what makes a launch need no deploy. What "support" means
  is the checklist in [`docs/platform-support.md`](./docs/platform-support.md);
  the silent one is `lib/platformMedia`, where a missing row means *no* image
  checks rather than permissive ones. **Post types are the other way round**
  (CON-311): the row's `supported_post_types` is the vocabulary, and the
  dictionary's `postTypes` only words it — a slug it does not list is offered
  under the row's own `post_types` label (`withOperatorPostTypes`) rather than
  dropped, because Harbor's selector was inert while this was an intersection.
  Read post types off a view or `resolve`, never off `getPlatformByZernioId`,
  which knows only the build's half.

- **A post's permalink survives publication and is not frozen with the rest**
  (CON-165). `published_url` is on `PostPayload` and must stay there: the PUT
  assigns it unconditionally, so an autosave that omits it clears the link on
  every published post. It is deliberately outside CON-251's content lock —
  recording a link is a post-publish act — which is what lets
  `PublishedUrlDialog` save one Zernio cannot verify, on a post that has
  already published as well as one about to. That path must always pass the
  typed URL through; it used to discard it, and nothing in the product asks for
  it a second time.

- **A post's sources are the same rule, one field over** (CON-233). `POST` and
  `DELETE /api/posts/:id/assets` own `used_asset_ids`, and `postToPayload`
  omits it — so the editor's autosave can no longer write the field at all,
  which is the point: it used to, and a keystroke inside the 600ms debounce
  cloned the pre-attach list and its flush undid the attach. Attach and detach
  through `attachToPost`/`detachFromPost` (`lib/postSources`), never through
  `changeDoc` alone — but keep painting through `changeDoc`, because a cache-only
  edit is dropped by that same clone. Two consequences worth knowing: a save's
  *response* is no longer evidence about the set either (it carries the row as
  the server read it, before any attach that landed since — hence
  `withHeldSources` in `lib/postCache`, applied at all three write sites in
  `usePost`), and both endpoints answer **409 while the post is `scheduled` or
  `published`**, sources being locked content under CON-251. Note
  `published_url` is in that same payload and is listed rather than omitted
  (CON-165): the server defaults it away on silence and *preserves*
  `used_asset_ids`, so the two fields are opposites and a builder that treats
  them alike is wrong about one of them.

- **A post's first comment is presence-aware but restated** (CON-360/361,
  shipped unflagged). `first_comment` and `first_comment_delay_minutes`
  have no endpoint of their own, so unlike `used_asset_ids` the autosave is
  their only writer and `postToPayload` sends them; the CON-251 lock accepts a
  restated value. `first_comment_status` and its three siblings are the
  workers' and never sent. The limit is the post-type rule's
  `max_first_comment_chars` (`0` = the type takes none), and a comment on such
  a type is **kept and blocked**, not cleared — the server's publish gate
  refuses it, and clearing would lose the text a switch back wants.

- **A post's type is a default, not a question.** *Auto*
  is the empty `platform_post_type` every post is **already** created with —
  `useAddPost` sends a campaign and a date and nothing else — so the feature
  stores nothing and waits on no endpoint; it reads a state that already existed
  as an intention rather than as an omission. While a post is automatic the
  format is derived on every render from the body and the attachments
  (`lib/postTypeAuto`), and the slug is written to the record on the way **out
  of `draft`** — every edge, not just the committing ones. That boundary is the
  server's and not a judgement call: `requirePlatformIfNotDraft` refuses a PUT
  carrying an empty type under any other status, so a post that crossed it still
  automatic could not be saved again at all. Hence `canBeAutomatic`, read in both
  directions — the picker offers *Auto* only to a draft, and the transition out is what pins. Pinning is one-way:
  reopen to draft and the post keeps the slug it resolved to.
  The ladder is `text-post → image-post → carousel → video → reel → short →
  thread`, loosest first, bounded by what the *campaign* enables — Auto can only
  land somewhere the picker would have offered. It never chooses Story, Article
  or Link post (editorial decisions the content cannot imply) nor a
  `whitelist_only` type (no rule to test). **`thread` is a rung wherever the
  post-type rule says `segmented`** — the server's own answer, which replaced a
  hard-coded list of chain-capable networks here. The ladder is also what a *pinned* thread demotes through
  when its body comes to one message (`demotedFrom`), with the chain rung
  barred so it cannot resolve straight back. **What an automatic post may
  have added to it is every rung's, not the one it resolves to** (CON-538):
  an empty post resolves to `text-post`, which takes no files, and the media
  card used to hide on exactly that answer — so `usePostMedia` hands the card
  `attachPolicy`, the widest of the rungs' policies (`widestPolicy`, the
  chain rung left out, its caps being per message), while the checks keep
  the resolved type's `policy`. Adding a file is what moves Auto up the
  ladder. See
  `docs/technical-decisions.md#auto-post-type`.

- **A post image is drawn from its display copy; only an animated one draws
  the original** (CON-547/548). Every image larger than 800px has a resized,
  uncropped copy in `thumbnail_url`, and a post's `cover_url` is that copy.
  Nowhere in the app draws a post image larger than that — the calendar card,
  the media tile, the alt-text dialog and the platform preview are all small
  — so they go through `attachmentDisplayUrl` (`types/attachments`), which
  falls back to `presigned_url` for an image with no copy (800px or under,
  or not reached by the backfill) and draws the original of an `is_animated`
  one, whose copy is a still. `presigned_url` is for the original's pixels —
  there is no lightbox yet; one would read it. The calendar reads `cover_url`
  as it is, so a GIF on a card is its first frame. URLs are signed against a
  10-minute window and the browser caches them, so **never key an element on
  its URL** (`PreviewMediaItem.id` is there for that) and never add a
  cache-busting parameter.

- **A planned post is a post with theses and no body** (CON-449). `planned`
  can only become `draft`, and only by gaining a body — the server moves it,
  so it has no button. Ideas are never posts: on the week calendar an idea
  with a target date is a dashed IDEA slot (`/api/ideas/slots`) that isn't
  counted, and COMPILE / DRAFT (`/api/ideas/compile`, `/api/ideas/draft`) turn
  ideas into planned posts or finished drafts, one per platform, through one
  form (`ideas/IdeaPostForm`) on the selection bar and the slot (CON-470).
  **Unscheduled is the default**: a post is dated only by a day the user
  chose or one planned on its idea, and the server has no way to leave a
  planned one undated, so the form says which rather than asking — and how
  many of the ideas have a day (CON-485). The form presets its platforms
  from the ideas' `plan`, each with the type the plan names, says what each
  "how many" choice makes, and names a single idea. Unscheduled drafts land
  in the calendar's Not scheduled panel — compact rows, "Platform · Type ·
  from N ideas" (`idea_count`), with a count and a drag hint — marked on top
  for the tab (`justWrittenStore`), the assistant's drafts as well as the
  list's; a draft lets go of the mark once it has a date. The toast's SHOW
  opens it, one toast per campaign when the drafts went to several. A
  drafted or compiled row says why it has its day (`dateFrom`: the idea's
  plan, or the day chosen). Deleting a post refreshes the ideas. "Used" is a
  fact, not a verdict: an idea carries `post_count`, the row says "Used in N
  posts", the opened idea lists them (MADE INTO: two lines a row, the whole
  row opening the post, a loading and an emptied state), and
  `used=used|unused` is a clause, facet and grouping like any other.

- **A post's original and adaptations are moved between on the post screen,
  and added to from it** (CON-639). An original or an adaptation opens with a
  strip of its message's posts — links, so Back and the pager keep working —
  and Overview's On N platforms lists them on every post. Adapt (the bar's,
  in Duplicate into draft's place, and the strip's) clones **the original**
  with `link: true` and the title left to the server, which keeps it; a
  linked copy never gets "(copy)". Every copy names the type it becomes —
  `copyType` in `lib/threadSplit`, a mirror of the server's rule, so the menu
  and the dialog say and send what the server would pick (CON-674). The
  several-platforms dialog is one `adapt` request, always from the original,
  and is exported for the calendars. Membership is per **account**, so the target lists are too
  (`lib/adaptTargets`). Every message write refreshes through
  `refreshAdaptations`, which re-reads each member's editor copy but only
  patches the open post's message fields — never a refetch over an unsaved
  edit. A carry-over's version rides on the one save that takes its text
  (`usePost.catchUpOnNextSave`), never on the payload. See
  `docs/technical-decisions.md#post-screen-adaptations`.

**A thread is one body with breaks in it** (CON-196/CON-284). The chain is
**derived from the body** rather than composed in separate inputs: the editor
stays the one Markdown card every post type uses, and the breaks come out of the
words. A chain that comes to one message is not a failure — it publishes as an
ordinary post, and `demotedFrom` (`lib/postTypeAuto`) picks which one on the way
out of draft. Shipped unflagged on 2026-09-18; `thread` is offered on X and on
Threads wherever the publisher declares the slug.

**The split is the server's, and that is the whole shape of this feature.**
R1 (ogen#140) had the client author `thread_segments` message by message and
restamped `content` from the first of them; R2 (ogen#144, merged 2026-09-10)
inverted it, which is the model this client already had. `posts.content` is now
canonical — literally what the author typed, `---` lines and all — and
`thread_segments` is `platforms.SplitThread` run over it on every write. Four
rules follow, and each of them is a thing not to undo:

- **Never send `thread_segments`.** A write carrying it is ignored, so
  `postToPayload` omits it and nothing on the screen keeps it in step. Saving
  the body *is* saving the thread — which also means a calendar drag or an
  unschedule can no longer flatten a thread by omitting a field it knows
  nothing about.
- **Never re-implement the split.** `POST /api/posts/thread/preview` is the
  client's only account of where a body breaks (`useThreadPreview`), and
  `lib/threadSequence` now places files on the messages that come back rather
  than cutting any itself. The splitter it used to hold broke at every blank
  line and took `***` as a divider; the server breaks on a CommonMark thematic
  break — three or more of a single `-`, `*` or `_` alone on a line — and with
  no divider anywhere packs the body to the ceiling. Two implementations in two
  languages is exactly what R2's explicit-segments design exists to avoid.
- **A message can be too long.** In manual mode the ceiling is not applied at
  all, so an over-long message is reported (`max_content_chars` with a
  `segment`) rather than cut. Length verdicts come off each segment's own
  `errors`, never from a count taken here — and the cards, the Checks row and
  the note under the editor all read that one verdict through `planThread`
  (CON-556). So does the post cap: `max_segments` on the answer, or on the
  `thread` rule before there is one.
- **Dividers make a thread** (CON-556). A divider line in a post that is not a
  thread is dropped when it publishes, and the ready gate refuses it
  (`thread_breaks_in_single_post`, CON-553). So under Auto a body with a
  divider resolves to `thread` ahead of the ladder, a pinned single post with
  one gets a failing Checks row with "Make it a thread" and a transition
  blocker, and `demotedFrom` never demotes a body that has one. The test is
  `hasThreadBreaks`, a mirror of the server's `HasThreadBreaks` — fenced code
  included, where a `---` is code, not a break.
- **A split the composer has not got is said, never waited on.** The plan's
  `state` names why there is none — pending, failed (with a Retry), no body, no
  platform — and a failure after an earlier answer keeps that answer as
  `outdated`, dimmed, rather than showing it as current. No surface draws an
  empty card or "0 posts".
- **A thread is written as one** (CON-584, concept B1; it replaced
  CON-557's seams). Each post is numbered down a thread line in the editor
  (`posts/editor/threadLinePlugin`), with its pictures, its count against the
  limit and — on the post holding the caret — Add media, Move up, Move down
  and Merge under it; a "+" between posts adds one. All of it is ProseMirror
  decorations, so nothing reaches the saved Markdown, and every control is one
  transaction over the body (`posts/editor/threadEdits`): dividers added,
  removed or moved, never a word changed. A post is found by its opening
  words in the editor's text (`lib/threadSeams`), not by the server's offsets:
  those count into the Markdown the server was sent, which for an
  assistant-written body is not the editor's. The author's own dividers are
  read off the document, so a post the server has not counted yet — one just
  added — is drawn and numbered at once. Ogen never cuts a post itself: one
  over the limit is offered "Split after …" at its last full sentence that
  fits, and a break the server made for length is offered as one to keep. A file follows its post's words, not its number
  (`sequence/threadFiles`): whatever moved, merged or was undone, the next
  split puts each file back on its own post. The total and
  the rule sit beside the title (`ThreadSummary`), replacing the note under
  the editor. The preview numbers its posts and points back: the caret's post
  is tinted there, and pressing a post puts the caret in it. A file dropped on
  a post uploads with that post's `segment_index`, through the media card's
  own checks (`uploadToPost`). **The thread line is the one place a file is
  put on a post** (CON-585): a picture under one post is dragged onto another
  to move it there, and the media card offers no per-tile "Post N" picker —
  on a thread it only lists, orders and removes the files.
- **A long post becomes a thread by the server's split, never a client cut**
  (CON-555/558). A post on a platform that takes threads, over its single-post
  limit and pinned to a type, is offered "Split into a thread" above the body
  and on its failing Length row (`lib/threadSplit`'s `splitOffer`). The button
  is `POST /api/posts/:id/thread/split`, which writes the dividers, the type
  and a version in one go — so the editor flushes its autosave first and lands
  the returned post, and Undo (the toast's, focused) is one `restorePost` of
  `previous_version_number`. The count it promises is the thread preview's,
  asked for this post too; over `max_segments`, or after a `thread_too_long`
  refusal, only "Rewrite as a thread" is offered — an assistant turn in the
  post's thread. Adapt — "Duplicate into draft" until CON-639 — is the
  server's clone with a target platform, and sends `target_post_type: thread`
  where the copy would land too long for one post (`duplicateTargets`), so it
  is split on the way. An
  automatic post is not offered the split: Auto already lands on `thread` for
  a body too long for one post, and the server refuses to split an empty type.
- **`segment_index` is optional and NULL means the root.** A file nobody moved
  needs no index written for it. The server still answers **422** to setting one
  on a post that is not a `thread`, on the upload and the PATCH alike, and that
  PATCH is presence-aware — never send `segment_index` alongside `position`.

The rest of the back end's half is unchanged from R1: the submit path fills
Zernio's `threadItems`, the post-type rule carries `segmented` (which replaced a
hard-coded list of chain-capable networks here), attachment validation counts
per message, and `thread` is on the Threads entry in `supportedPlatforms`, so
`aheadOfPublishers` is gone with the vocabulary gap it covered.

**The one thing that held this back was the divider, and it is fixed.** The
live run on 2026-09-16 found `platforms.isRuleLine` taking three or more
**hyphens** while the divider this app writes is `***` — BlockNote's Markdown
serialiser emits the default rule marker and normalises a typed `---` to it, so
no author could put a hyphen rule in the body, and every authored thread came
back from the preview endpoint as one message with a literal `***` in the middle
of it. ogen#156 (merged 2026-09-16) widened the test to the CommonMark thematic
break and, in the same commit, made `char_count` measure the *visible* text
(`FlattenSocialText`/`VisibleLen`, a port of `lib/socialText.ts`) rather than the
raw Markdown — so `**bold**` no longer spends 8 characters and the auto-split no
longer cuts through a markup run. Both halves were the ask; neither is
normalised on this side. The flag came out on 2026-09-18. See
`docs/technical-decisions.md#thread-sequence`.
