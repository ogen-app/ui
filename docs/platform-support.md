# Adding a platform

Since CON-292 the platform catalogue belongs to the **operator**, not to a
migration we ship. Rows live in the `platforms` table, are added and edited in
Harbor, and `GET /api/platforms` returns the ones with `enabled = true`, ordered
by `sort_order`.

The front end does **not** follow blindly. `lib/platformDictionary` is the list
of networks this build can render, and `buildPlatformViews` drops any row whose
`zernio_id` is not in it. That is deliberate: a platform reaching the app with no
mark, no preview frame, no caption fold, no media rules and no analytics mapping
is broken in five places at once, not merely plain. So the launch order is fixed:

> **Ship support here first. An operator flips `enabled` after.**

Which is what makes it a one-toggle launch with no deploy — the deploy already
happened, possibly months earlier.

## The key is `zernio_id`, never the sqid

A row's `id` is a sqid the server mints. For a platform an operator creates it
cannot be known at build time, so nothing in this app is filed under it — it
addresses a row, and that is all. `zernio_id` (`twitter`, `linkedin`, `tiktok`)
identifies the *network*, and every table below is keyed by it.

Code holding a sqid — `post.platform_id`, a campaign's `target_platforms[].id`,
an analytics key — translates through **`usePlatformCatalog().resolve`**, which
takes either identifier. That hook is the only place the two meet; it reads the
platforms query, so it is a hook rather than a module lookup.

## The checklist

Everything below is required before a platform's switch may be flipped. Items 1
and 5 are enforced by `platformDictionary.test.ts`; the rest are not, so they are
the ones to actually check.

1. **Dictionary entry** — `PLATFORMS` in `lib/platformDictionary.ts`: `zernioId`,
   `name`, `icon`, brand `color`, and labels for the `postTypes` it expects to
   publish. Labels are ours, not the seeded `post_types` wording — but the list
   is wording, not a limit (see below).
2. **Preview** — `components/posts/preview/PostPreviewPanel.tsx`: a renderer in
   `RENDERERS`, plus membership in `FEED_TILES` and in whichever of
   `STORY_NETWORKS` / `THREAD_NETWORKS` / `CAROUSEL_NETWORKS` apply. Without a
   renderer the preview card falls back, which is survivable but wrong-looking.
3. **Caption fold** — `PLATFORM_FOLDS` in `lib/socialText.ts`: where the network
   hides the rest of a caption behind "see more". Absent means the preview never
   folds.
4. **Sequences** — nothing to add. Whether a network publishes chains is the
   post-type rule's `segmented`, read off `GET /api/platforms/:id/
   post-type-rules`; the hard-coded list this step used to name is gone
   (CON-284). Offer the `thread` slug in the platform's `postTypes` and the
   rest follows.
5. **Media rules** — a row in `lib/platformMedia.ts`. This one fails *silently*:
   `getPlatformMedia` answers `{}` for a platform it has never heard of, and an
   empty policy means the editor runs **no** image checks at all rather than
   permissive ones. An oversized file then sails through to a publish-time
   rejection. (YouTube is the one deliberate exception — it publishes video only.)
6. **Server-side** — the row needs `zernio_id`, `supported_post_types` and its
   constraint jsonb filled in, and Zernio needs to actually support the network.
   Ours is the display half; theirs is whether anything can publish.

Post types are **not** the same rule one level down (CON-311). Which types a
platform offers is the row's `supported_post_types`, edited in Harbor; a slug
there that `postTypes` does not list is offered anyway, under the row's own
`post_types` label (`withOperatorPostTypes`). What a type needs from this build
is only wording: the preview is per platform, the Auto ladder names its own
slugs, and the attachment and length rules come off the server, which treats a
slug it has no rule for as whitelist-only. So a `postTypes` entry is how to give
a type our label, a place in the order or a release `flag` — never what makes
it reachable. Removing a slug in Harbor withdraws it from every picker; a post
that already carries it keeps its label.

## Global limits we mirror blind

`platform_global_limits` is a single operator-editable row, and no REST endpoint
serves it whole. We hold one copy:

| Ours | Where | Server column |
| --- | --- | --- |
| `MAX_ALT_TEXT_CHARS` | `lib/assetStatus.ts` | `max_alt_text_chars` |

It matches the seeded value today. Change it in Harbor and the client will not
notice — it will keep measuring against the old number and the server will reject
at publish. `MAX_VIDEO_UPLOAD_BYTES` is *not* in this table: it is deliberately
ours and below the server's ceiling, so it wins on purpose.

`max_thread_segments` left this table with CON-556: the thread preview answers
with it as `max_segments`, and the `thread` post-type rule carries it too
(CON-553), so the composer reads the server's number. The fix for the one left
is the same — ride along on a response the client already reads. Until then,
changing it is a coordinated change, not a config edit.
