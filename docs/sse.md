# Server-Sent Events in the UI

What this front end consumes from the API's SSE surface, what it doesn't, and
what has to exist before it can. Written for CON-134; the backend inventory it
is checked against is Serhii's 2026-07-30 survey on that ticket.

Verified against the local API on 2026-08-03 by opening the streams from the
browser and timing what arrived, then checked against `ogen` `origin/main`
(`a2e1435`). Where a claim here is measured rather than read off the code, it
says so.

> **The backend crash that blocked this is fixed** (CON-158). Finding 5 — a
> client disconnecting from `/api/events` panicking the API process — was
> repaired on `ogen` `main` by detaching a logging context before the writer
> goroutine starts, and re-checked on 2026-09-05. The notification stream added
> for CON-242 was written to the repaired pattern, so it never carried the bug.
> Finding 5 at the bottom of this file keeps the diagnosis, because the shape of
> the mistake is easy to make again.

## What the UI consumes today

Five streams. Three are **per-request POST flows** — the request opens a stream,
the stream ends when the work does:

| Endpoint | Consumer | Events handled |
| --- | --- | --- |
| `POST /api/assistant` | `services/api/assistant.ts` | `explanation_delta`, `tool_call`, `tool_result`, `pack_loaded`, `complete` (with `touched[]` and the packs' `results`), `error`; the packs' own events: `content_delta`, `draft_post_post`, `clone_complete`, and any `*_step` as progress |
| `POST /api/posts/:id/assess` | `services/api/quality.ts` | `step`, `complete`, `error` |
| `POST /api/campaigns/:id/generate-draft` | `services/api/contentPlan.ts` | `step`, `post`, `warning`, `complete`, `error` |

The other two are long-lived and carry things the tab did not itself start:

| Endpoint | Consumer | Guarantee |
| --- | --- | --- |
| `GET /api/events` | `stores/eventStreamStore` | at-most-once, no log — a hint that a cache is stale |
| `GET /api/notifications/stream` | `stores/notificationStreamStore` | durable; the table is the log and `Last-Event-ID` replays from it |

The second landed with CON-242 and is the answer to the last item under *Still
open* below: a run that outlives the tab now leaves a record, so "this finished
while you were away" is a row rather than a silent invalidation. The two are
deliberately separate connections — one is an invalidation bus and the other is
an inbox, and the guarantees above are why neither can stand in for the other.
What they share is the machinery for staying open (`lib/streamConnection`:
backoff, silence watchdog, subscriber counting), written once.

`EventSource` is not used anywhere and can't be: it is GET-only, can't carry a
JSON body, and can't set `X-Workspace-Id` — so all five read the wire format off
a `fetch` response body.

The universal assistant (CON-450) replaced the per-subject
`/api/{posts,campaigns}/:id/assistant` streams: one endpoint, one thread per
scope (`workspace`, `campaign:<id>`, `post:<id>`), with history at
`GET /api/assistant/threads/:scope/messages`.

## What it does not consume

- `POST /api/campaigns/:id/enrich-brief`
- `POST /api/campaigns/:id/consistency-check`
- `POST /api/campaigns/:id/undo`

Four of the six campaign flows stream server-side with no caller here.
`streamDraftPlan` has a client but no caller either — the content-plan UI that
would use it isn't built yet.

## `/api/events`, as measured

`topics` is **required** — without it the endpoint answers `400`:

```
{"error":"topics query param is required (e.g. ?topics=all or ?topics=job:*,entity:post:abc)"}
```

Filter grammar (`src/eventhub/topic.go`): `all`, exact `kind:id`, or prefix
`kind:*` where the `*` is the last segment. Observed namespaces: `zernio:sync`,
and per the error message `job:*` and `entity:post:<id>`.

With `?topics=all` the stream behaves correctly:

- `200`, `content-type: text/event-stream`, `cache-control: no-cache`,
  `x-accel-buffering: no`
- `: ping` heartbeat at 29ms and again at 20.0s — **the 20s heartbeat is real**
- Delivery is **progressive**, not buffered to the end: a real event landed at
  7.5s between two heartbeats

A frame looks like this:

```
id: 
event: zernio.sync.ok
data: {"id":"","topic":"zernio:sync","type":"zernio.sync.ok",
       "payload":{"summary":"upserts=1 soft_deletes=0"},
       "created_at":"2026-08-03T19:27:29.754683178Z"}
```

Note the envelope repeats the event name in `type` and carries `topic`,
`payload` and `created_at`.

## The event catalogue

From `origin/main`. Every publisher and every type:

| Topic | Types |
| --- | --- |
| `entity:post:<id>` | `assistant.completed`, `assistant.failed`, `assessment.started`, `assessment.completed`, `assessment.failed`, `post.cloned`, `post.piece_changed`, `post.restored`, `post.thread_split`, `post.scheduled`, `post.analytics.updated` |
| `entity:campaign:<id>` | `assistant.completed`, `assistant.failed`, `content_plan.completed`, `content_plan.failed` |
| `entity:zernio_account:<id>` | `zernio.account.attached`, `zernio.account.attach_failed`, `zernio.account.updated`, `zernio.account.disconnected`, `zernio.account.revived` |
| `zernio:sync` | `zernio.sync.ok`, `zernio.sync.failed` |

`job:<id>` and `user:<id>` are documented topic shapes with no publisher yet.

**One naming convention, since CON-285** (ogen#161, 2026-09-17): dotted, here
and on the notification stream both. The nine snake_case types above were
renamed in place — `assistant_completed` → `assistant.completed`, `post_cloned`
→ `post.cloned` — with no compatibility window, because a wire name nobody
persists needs none. What the server *does* persist keeps the old spelling on
purpose: `post_logs.event_type` and the `tenant_activity_events` taxonomy still
read `post_cloned`, so history does not split across two spellings.

## Findings

**1. Replay is not on the table, by design.** The endpoint's own docs are
explicit: delivery is *at-most-once*, the server holds *no event log*, and the
`Last-Event-ID` request header is **accepted and ignored**, reserved for future
replay. So a UI consumer must not be built around resumption. The documented
contract is: **reconnect, then reconcile via REST.** That makes cache
invalidation the recovery path, not event replay.

The empty `id:` I measured is real but narrower than it looks: the two zernio
worker publish sites (`publishAccountEvent`, `publishSyncEvent`) build their
event without an `ID`, while every other publisher mints one with
`models.NewID()`. The writer always prints `id: %s`, so those two produce a
blank line. Cosmetic today given replay is off; worth a one-line backend fix
before ids ever start meaning something.

**2. Nothing here can survive a disconnect.** There is no reconnect or backoff
logic in the repo. For the POST flows that is defensible: a dropped stream is a
failed request and the user retries. For `/api/events` it is disqualifying,
because the hub **deliberately disconnects slow subscribers** as its
backpressure strategy — the docs say in as many words that the client should
reconnect and reconcile. A reconnect loop is not polish on this feature; it is
the feature.

**3. There were two SSE parsers, and they disagreed.** `lib/sse.ts` (assistant,
quality) and `createSSEParser` in `services/api/contentPlan.ts` had been written
separately. **Fixed** — `lib/sse.ts` is now the only one, and the differences
below are its test cases:

- `contentPlan` trims `data:` values; `lib/sse.ts` doesn't. Harmless for JSON,
  wrong for any raw-text delta.
- `lib/sse.ts` drops frames with no `event:` line; the spec defaults those to
  `message`, which is what `contentPlan` does.
- `contentPlan` drops frames with no `data:` line, so an event-only frame is
  lost there.
- `lib/sse.ts` matches `"event: "` **with the space**. The server always emits
  one, so this works, but it breaks on a spec-legal `event:x`.
- Neither reads `id:` or `retry:`.

Both handled the `: ping` heartbeat correctly, one deliberately and one by
accident. None of the four disagreements was visible against today's backend,
which is exactly why they had survived.

**4. The one-flush note in `lib/sse.ts` is about the AI flows, not this
stream.** That comment records the backend delivering a whole turn in a single
flush at the end (first byte ~58s). `/api/events` is measured above as
genuinely progressive, so the note should not be read as applying to it. The
AI-flow timing was **not** re-measured for CON-134 and may well be stale.

**5. A disconnecting client crashes the API — fixed, see the note at the end of
this finding.** Found by running the consumer below against the local stack: the
process died four times, each time with the same panic.

```
panic: runtime error: invalid memory address or nil pointer dereference
fasthttp.(*RequestCtx).UserValue(...)
logging.RequestIDFrom(...)
handlers.(*EventsHandler).Stream.func1 — src/handlers/events.go:154
```

`origin/main` `src/handlers/events.go:154`, inside the `SetBodyStreamWriter`
goroutine:

```go
slog.ErrorContext(c.Context(), "sse write failed", ...)
```

fasthttp releases the `RequestCtx` when the handler returns, so reading a value
off it from the writer goroutine dereferences freed memory. The comment three
lines above the block says exactly this — *"the fiber ctx is cancelled the
moment this handler returns, so the writer goroutine must not depend on it"* —
and captures `sessionID` into a local for that reason; the logging call added
later reaches past it. Line 165's `slog.InfoContext(c.Context(), …)` is the same
bug on the session-expiry path.

It fires on the *error* path, which is why the read-only probes in this document
never hit it and a reconnecting consumer hits it constantly: every client
disconnect is a failed write. A Go panic in a goroutine takes the whole process
down, so **any authenticated client can kill the API by opening `/api/events`
and closing the tab.**

The fix is to log the captured `sessionID` without the request context —
`slog.Error(...)`, or a context built before the handler returns. Backend
change; nothing the UI can work around.

**Fixed, and the fix is worth reading.** `ogen` `main` now builds the logging
context *before* the handler returns and hands the goroutine that instead:
`reqID, _ := logging.RequestIDFrom(c.Context())` on the handler side, then
`logCtx := logging.WithRequestID(context.Background(), reqID)` carrying the user
and tenant, and every `slog.*Context` inside the writer takes `logCtx`. So the
writer-side logs still correlate with the request and nothing reaches the
recycled `RequestCtx`. The comment above it names CON-158 and spells out why —
the panic lands on a goroutine Fiber's recover middleware cannot see, which is
what turned a logging slip into a process kill.

**The notification stream never had it.** `src/handlers/notifications.go`
(CON-242) was written to the repaired pattern: it detaches both a `logCtx` and a
`queryCtx` before `SetBodyStreamWriter`, and the last `c.Context()` in the file
is the call that installs the writer. Checked against `main` on 2026-09-05 by
reading both handlers. This answers the question the `activity` flag comment
recorded as open — the second long-lived stream neither shares the fault nor
needs its own fix.

## What was built

All of it lives behind one mounted hook and touches no existing screen.

| Piece | Where |
| --- | --- |
| The single parser (finding 3) | `lib/sse.ts` + `lib/sse.test.ts` |
| Envelope + connection types | `types/events.ts` |
| Stream client | `services/api/events.ts` |
| Event type → query keys | `lib/eventRouting.ts` + tests |
| Connection manager, backoff, reconcile | `stores/eventStreamStore.ts` |
| Mount point | `hooks/useEventStream.ts`, `routes/_authenticated.tsx` |
| "Reconnecting…" indicator | `components/layout/LiveStatus.tsx` |
| Duplicate-run suppression | `lib/localRuns.ts` |

Decisions worth knowing:

- **It is an invalidation bus, not a notification feature.** Nearly every event
  means "a query you hold is stale", so the default action is
  `invalidateQueries` and no visible UI. Two events toast
  (`zernio.account.disconnected`, `zernio.account.attach_failed`): unexpected,
  actionable, and invisible on whatever screen you're on.
- **Runs this tab owns are muted.** Every AI flow reports twice — once down the
  POST stream the caller is rendering, once over the hub. `localRuns` tracks the
  first so the second is dropped, which keeps a refetch off a cache the running
  flow is still writing.
- **`zernio.sync.ok` is gated on its summary.** It fires on a timer for the
  whole tenant rather than in response to anything a user did, so left ungated
  it would refetch three queries on that schedule in every open tab forever.
  `upserts=0 soft_deletes=0` now invalidates nothing; an unreadable summary
  counts as a change, because being wrong towards a refetch is the cheap
  direction.
- **Reconnect reconciles rather than resumes** (finding 1). `RECONCILE_FILTERS`
  is the union of every target in the routing table, and pending autosaves are
  flushed first so a refetch can't restore pre-edit content over what someone is
  typing.
- **A silence watchdog, not just an error handler.** Verified on the local
  stack: killing the API left the `fetch` pending indefinitely with the UI still
  looking healthy — no error, no close. Three missed heartbeats (65s) now force
  the reconnect.
- **The indicator stays quiet for the first two retries**, and there is no
  "connected" state. A green light people learn to ignore doesn't make its red
  twin any louder.

### Still open

- **Topics are `all`.** Narrowing to the mounted screens would mean
  re-subscribing on every navigation for no privacy gain, since the server
  already scopes to the tenant. Revisit if event volume grows.
- **`id:` is parsed and unused on `/api/events`.** The hub reserves the field
  and ignores what is sent back, so there is nothing to resume into. The
  notification stream is where replay actually happens.
- **A healthy connection now ends twice an hour, and this side cannot tell that
  from an outage.** The 30-minute lifetime (CON-286, below) closes the stream
  cleanly, which is exactly what a drop looks like from here — so every recycle
  runs the full reconnect path: `flushAllPendingSaves`, the whole of
  `RECONCILE_FILTERS`, and `LiveStatus` showing *"Catching up… / Refreshing what
  changed while the connection was down"* when nothing was down. The cost is
  bounded — `invalidateQueries` only refetches queries that are mounted, and
  `attempts` resets on open so the *"Reconnecting…"* half stays quiet — but a
  recovery affordance built for an outage is now on a timer. The fix is to
  measure the gap rather than count the reconnect: a close that was clean, with
  no watchdog silence, reopening inside a couple of seconds, has missed at most
  a second of an at-most-once bus and should skip both the reconcile and the
  badge. That trade — a ~1s hole twice an hour against 48 catch-ups a day — is
  the thing to decide, and it is ours to decide alone; no server change can tell
  us, short of a frame announcing the recycle before the close.
- **Past the cap, eviction rotates rather than settles.** The 10 subscriptions
  are per *user* across both streams and every device, so the ceiling is 10 tabs
  today and **5 once `activity` turns the second stream on**. Above it, each
  tab's reconnect evicts another tab's stream, which reconnects a second later
  and evicts a third, indefinitely — with a full reconcile in each victim. It is
  strictly better than the wedge it replaced, and oldest-first at least evicts
  the connection nearest its own recycle, but nothing damps it. Asked on CON-286
  for a cap of ≥ 2 × expected tabs before Activity ships; Serhii offered the
  constant.

### Closed since

- **Ten leaked slots killed both streams for a user, permanently** (CON-286).
  The cap was never reclaimed on a client that vanished without a clean close:
  `SetBodyStreamWriter`'s goroutine only exits on a write *error*, and the 8-byte
  heartbeat keeps succeeding into the kernel buffer of a half-dead socket, so the
  goroutine parked forever holding its slot and the `defer unsubscribe()` — which
  was already the first statement in both handlers — never ran. Measured on the
  local API: 328 connects against 318 disconnects, the first `429` six minutes
  after boot and the same user still saturated 39 hours later. Fixed by
  [ogen#142](https://github.com/ogen-app/ogen/pull/142) (merged 2026-09-08) in
  two layers: the hub now **evicts the user's oldest subscriber** at the cap
  instead of refusing the newcomer — so a reload always opens, and closing the
  evicted channel unparks that zombie's goroutine — and every connection on both
  streams gets a **hard ~30-minute lifetime** (`defaultStreamLifetime`), a reaper
  keyed on age rather than on a write succeeding. **The client needed no change**
  and got none: a clean server close already falls into the same retry tail as a
  drop (`streamConnection.ts`), the notification stream already sends
  `Last-Event-ID` fresh per attempt so the recycle's gap replays, and
  `/api/events` already reconciles over REST because it has nothing to replay.
  What the fix did leave behind is the two entries above.
- **A run that outlives the tab has no UI.** Closed by CON-242: the notification
  table records what finished, `GET /api/notifications/stream` replays it from
  `Last-Event-ID`, and Activity renders it (`docs/activity.md`). The hub still
  only invalidates, which is now the right division of labour rather than a gap.
- **`seq` read back as `0`, so replay could never advance.** Measured
  2026-09-04 against ogen@e722bab: the column was right and a *live* frame was
  right, but `bun:"seq,scanonly"` kept it out of the generated `SELECT`, so
  every row `List` / `ReplaySince` returned carried 0 — a cursor of 0, which
  `parseCursor` reads as "no cursor". Fixed by
  [ogen#139](https://github.com/ogen-app/ogen/pull/139) (merged 2026-09-04):
  the tag is `nullzero,autoincrement`, which still lets the sequence assign on
  insert while keeping the column in reads, and the new test asserts `seq` on a
  row coming back from a *read* rather than off the inserted model — the reason
  the original suite stayed green. **Not yet exercised from the client**: the
  UI was written for the fixed server and needs no change, but the round trip
  is unverified, so replay is proved by the server's tests and not by ours.
