/**
 * Front-end feature flags.
 *
 * The front end runs ahead of the API: a feature the server can't back yet
 * ships to `develop` with its flag **off** rather than waiting on a branch.
 * Every such feature gets an entry here, and the entry says what it is waiting
 * for — that comment is the hand-off to the back end. When the endpoint lands,
 * re-test against the real thing and *then* decide the flag's fate. See the
 * global rules in `CLAUDE.md`.
 *
 * Today a flag is a constant in this file: flipping one is a one-line edit and
 * a deploy, which is all it needs to be while the only people switching them
 * are the people writing them.
 *
 * **This is the seam for the server.** When flags become BE-driven the values
 * move behind `useFeatureFlag`, and every call site stays as it is — which is
 * why components read the hook rather than the record. Nothing else may read
 * `FEATURE_FLAGS` directly.
 *
 * It is already the seam for one thing: on staging and in local dev a flag can
 * be forced per browser, so one person can exercise a half-built feature while
 * everyone else keeps testing the app as it ships (`flagOverrides.ts`). That
 * layer is off in production — the container doesn't set `DEV_TOOLS` — so the
 * two functions below are the record and only the record there.
 *
 * A flag is not a permission: it decides whether a feature is built yet, never
 * whether someone is allowed to use it. That stays server-side either way.
 *
 * Adding one: add an entry here, read it with `useFeatureFlag('<id>')`, and
 * render nothing when it is off. Removing one is the point — a flag whose
 * feature has settled should be deleted along with the `off` branch of the
 * code, not left switched on forever.
 *
 * **A flag's life ends at the second merge, not the first.** Turning it on is
 * one deliberate step; deleting it is the next, once the feature has survived
 * one real deploy and nobody has reached for the switch. A flag left on is not
 * a flag — it is a branch nobody takes and a question every reader of the call
 * site has to answer ("and when this is false?") for code that has not run
 * since the day it shipped. The off-branch rots quietly, and the person who
 * eventually deletes it cannot tell stale scaffolding from a deliberate
 * fallback. `campaign-goals` and `campaign-scheduling` sat on for four weeks
 * before this rule existed; they were the reason for it.
 *
 * The `false` entries below are the healthy ones — the count is not the metric.
 * They are holding unshippable work on `develop`, which is the whole point of
 * the mechanism. It is the `true` ones that are on a clock.
 */
import { readFlagOverrides } from './flagOverrides'

const FEATURE_FLAGS = {
  /**
   * Tasks (CON-234): the workspace's open work, its own module directly under
   * Activity in the rail.
   *
   * Separate from Activity because they are different objects and will land
   * at different times. A task is a **level** — a condition that stops being
   * true when it is fixed — where a feed entry is an **edge**, a timestamped
   * fact that stays true forever (`docs/tasks.md`). Keeping them apart is
   * what stops the feed filling with stale rows nobody can clear.
   *
   * **Waiting on:** a tasks table. A task is a record — it is written by a
   * person or raised by the system from a warning, it carries an assignee and
   * a done state, and it outlives the condition behind it. None of that is
   * derivable, so the prototype stores the whole list as JSON in one tenant
   * key/value row (`tasks`), the same stand-in `campaign-accounts` uses while
   * waiting for its column. What that cannot do, and the table must:
   *   · **row-level writes** — every change here rewrites the entire list, so
   *     two people editing different tasks in the same second means the later
   *     write wins for both;
   *   · **server-side reconciliation** — raising and auto-resolving happens on
   *     the client, so it only runs while somebody has one of the two screens
   *     open, and exactly one may do it (`useTaskReconciliation`);
   *   · **telling the assignee** — assignment writes a membership id and
   *     nothing else happens. CON-242 built the channel, but its producers are
   *     server-side and a task lives in a key/value row, so there is nothing to
   *     emit from until tasks are rows.
   *
   * `assigned_to` does not exist on any model today, which is the column this
   * starts from. The row is also workspace-wide and readable by every member,
   * which is right for shared work and wrong for work assigned to a person.
   *
   * Switch this on once tasks are rows, migrate the key onto them, and re-test
   * — the intent is that the rule set keeps raising tasks alongside the
   * hand-written ones, not that it is replaced.
   */
  tasks: false,

  /**
   * "Accounts & Post Types" in campaign settings: the campaign targets an
   * **account on a platform** rather than the platform, so a workspace with two
   * Facebook pages can send a campaign to one of them, or to both with
   * different post types.
   *
   * **Waiting on:** an account dimension on the campaign. `CampaignPlatform` is
   * `{id, post_types}` (`models/types.go`), the column is jsonb, and the
   * handler drops any field it doesn't know — so a per-account choice sent to
   * `PUT /api/campaigns/:id` is lost on the round trip. It needs
   * `CampaignPlatform.AccountID` (`""` = the placeholder kind, i.e. today's
   * platform-level entry) with the content-plan flow and the submit worker
   * reading it, plus a uniqueness rule on `(platform, account)`.
   *
   * Until then the choice lives in the tenant key/value store
   * (`campaign-accounts.<campaignId>`, see `useCampaignAccounts`) and the
   * campaign's own `target_platforms` is written from it at platform
   * granularity, so nothing downstream reads half-backed data. When the column
   * lands, migrate the key onto it, re-test, and delete this flag with its
   * off-branch (`PlatformsControl`).
   */
  'campaign-accounts': false,

  /**
   * The marketing-email switch on Profile (CON-155). **Off — waiting on the
   * back end.** CON-154/CON-155 shipped the suppression engine, but every
   * endpoint it exposes is public and token-gated: it verifies a signature
   * lifted from an email footer, not a session, so nothing there can say
   * whether the signed-in user is subscribed. Needs `GET`/`PUT
   * /api/users/:id/email-preferences` behind `requireSelf` — contract in
   * `services/api/emailPreferences.ts`, asserted by its test. Switch this on
   * once the handler answers, and delete the flag once it has been exercised
   * against the deployed API.
   */
  'email-preferences': false,

  /**
   * Deleting one saved version of a post, from the version-history panel
   * (CON-168). Off until the API grows `DELETE /api/posts/:id/versions/
   * :versionId` — `handlers/posts.go` registers `GET`/`POST` on `/versions`
   * and `POST /restore` and nothing else, so the call 404s today. Requested on
   * CON-44; the client, the menu item and the confirm step are already written.
   */
  'post-version-delete': false,

  /**
   * The help centre (CON-173) — Help in the top bar and the rail panel it
   * opens, the contextual triggers and the `#help/<key>` deep link. **On since
   * 2026-11-19** — delete it, with its off-branch, at the first review after
   * it has been through a deploy.
   *
   * There is no API behind it: articles live in the Sanity project
   * `getogen.com` already runs (schema: `studio/schemaTypes/helpArticle.ts`,
   * deployed to the hosted Studio), and the app reads them from the public
   * `production` dataset. Every screen has a published article (first drafts,
   * to be rewritten in the Studio), and the app's four origins and
   * `localhost:9010` are registered for CORS (without credentials). Every
   * build reads it, dev included. See `docs/help-centre.md`.
   */
  'help-center': true,

  /**
   * Series — the recurring things a workspace makes, and what each campaign
   * runs of them (CON-264).
   *
   * A series is a **standing instruction**: a name, and how one is built. "This
   * day in finance history", "Weekly news digest". It is re-read every time it
   * produces a post and never finished, which is what makes it Foundation
   * material rather than an idea — an idea is inventory and gets spent.
   *
   * The word people arrive with is *content pillar*, and it means at least four
   * incompatible things (broad themes, mix ratios, recurring segments, message
   * pillars). This models the third, because it is the only one a generator can
   * act on and the only one analytics can group by. A theme collapses into it —
   * "People who made an impact" is a series with a person-shaped slot — so one
   * object covers both readings without a second table.
   *
   * **The definition is the workspace's, the run is the campaign's.**
   * `/foundation/series` is the library; a campaign picks from it and gives each
   * a rhythm on its **Strategy** page (`CampaignSeriesCard`), which is where all
   * the work happens. A campaign may also define one locally and promote it once
   * it proves it recurs, so the library fills from use instead of being seeded
   * with four generic nouns at onboarding.
   *
   * That card was a band on the campaign's Foundation page until CON-305, when
   * the documents became their own module and took the page with them. The mix
   * is still derived and never typed: rhythms are set per series, the share is
   * computed against `postGoalTotal`, and the sentence stating it is printed
   * once, under the post goal. There is deliberately no percentage picker — a
   * mix you type is a plan you break in week two, and a mix you derive is a
   * fact.
   *
   * **Backed by the API** since CON-496: `/api/series`, a campaign's runs
   * attached, detached and re-rhythmed one at a time, `series_id` on ideas and
   * posts — wired in CON-508, with the claims ported from `seriesplan.Days`.
   * **Waiting on** the live pass against it (create, promote, attach, every 2
   * weeks on Tuesday, a plan whose series ideas land on Tuesdays), then this
   * flag goes. Still owed by the API: `series_id` on idea slots (CON-512) and
   * analytics grouped by series.
   */
  series: false,

  /**
   * Content formats — how-to, explainer, listicle, digest (CON-264).
   *
   * **A vocabulary, not a library.** A fixed table in `lib/contentFormats.ts`
   * and a picker, with no page, no CRUD, no empty state and no Foundation
   * section. That is the whole difference between this costing nothing and it
   * being a second Series.
   *
   * A fixed list is enough because a bare format label already carries a recipe
   * — the vocabulary is shared with the model, so "how-to" implies an opening,
   * a numbered middle and a takeaway in a way "Education" never implies
   * anything. It is the one axis here that needs no configuration to be useful,
   * which is why it is a separate flag: it pays off in a workspace that has
   * never opened the Series page.
   *
   * **Not `platform_post_type`.** That is the container — carousel, reel,
   * thread — and it is already modelled and already derived (Auto, `lib/postTypeAuto`).
   * This is the rhetorical shape, and a how-to can be any container at all. The
   * two never compete for the same decision.
   *
   * Optional everywhere, on purpose: a post may have no format, and nothing
   * warns about it. Forcing the classification is the mistake CON-210 paid for
   * with its three-mode source picker.
   *
   * **Backed since CON-329**: `content_format` on the post, presence-aware on
   * the PUT, inside CON-251's lock, and read by the post assistant. **Off
   * until the client is re-tested against a running API** (global rule 4): set
   * a format and reload to see it in the Format column, clear it, and change it
   * on a scheduled post for a 409. The contract was checked against ogen#191's
   * code, not against a live server. Still to come, and not gating this: the
   * series' own `content_format` (CON-330) and analytics grouped by format.
   */
  'content-formats': false,

  /**
   * Telegram channels and groups as a network (CON-592, API in CON-589): the
   * dictionary entry, the bot connect dialog, the chat-type rows and topics,
   * the Telegram switches, its preview, live edit and delete, and the
   * no-numbers analytics.
   *
   * **Waiting on:** ogen#367 (connect endpoints, `platform_options`, live edit
   * and unpublish, `chat_type` / `publish_issue`, the `connect_mode` /
   * `analytics_supported` / `live_edit_supported` columns) reaching `main`, and
   * an operator enabling the Telegram row in Harbor (CON-593). Off, the
   * dictionary has no Telegram entry, so `buildPlatformViews` drops the row
   * and every screen behaves as before. Built against the contract in
   * CON-589's PR description, not a running server: re-test the connect (both
   * ways), a forum topic, a live edit and a delete on dev before switching on.
   */
  telegram: false,

  /**
   * Pinterest as a network (CON-591, API in CON-590): the board step of the
   * connect, each account's default board and link tagging, the board on a
   * pin and its picker, the Link card, the cover and AI label, the pin checks
   * and advice, the 2:3 crop, the preview, the campaign's boards and link, and
   * the account numbers on Analytics.
   *
   * **Waiting on:** ogen#368–#370 (board endpoints, `settings.tagLinks`,
   * `platform_options.pinterest`, the `requires_title` / `destination_link`
   * text constraints, `/advice`, the crop endpoint, campaign
   * `target_platforms[].options`, `/analytics/pinterest/account-insights`)
   * reaching `main`, and an operator enabling the Pinterest row in Harbor. Off,
   * the dictionary has no Pinterest entry, so `buildPlatformViews` drops the
   * row and every screen behaves as before. Built against those PRs' code, not
   * a running server: re-test a connect with several boards, a board created
   * from the picker, a crop and a scheduled pin on dev before switching on.
   * Also waiting on the API for `board_status` on reads (the gone-board state
   * is worked out here from the board list until then) and for Ogen-made
   * images to default the AI label.
   */
  pinterest: false,

  /**
   * One "Post to" selector for every network (CON-591 board 3 B): a single
   * trigger and menu, grouped by network, choosing the platform, the account
   * and — on Pinterest — the board in one save. Replaces the Overview's
   * Platform and Account rows; off, those two rows are as they were.
   *
   * Needs nothing new from the API for the networks it already had. Off until
   * it has been used on dev against real accounts — a post moved between
   * networks, a pick on a platform with several accounts, a reconnect row —
   * since it replaces the rows every post is placed with.
   */
  'post-to': false,
} as const satisfies Record<string, boolean>

export type FeatureFlag = keyof typeof FEATURE_FLAGS

/** Every flag this build declares — what the dev-tools panel enumerates. */
export const FLAG_IDS = Object.keys(FEATURE_FLAGS) as FeatureFlag[]

/**
 * The value in force: the build's, unless this browser has been told otherwise
 * on staging or in dev. `readFlagOverrides()` is `{}` in production, where this
 * is a property lookup and nothing else.
 */
function resolve(flag: FeatureFlag): boolean {
  return readFlagOverrides()[flag] ?? FEATURE_FLAGS[flag]
}

/**
 * What this *build* says, ignoring any override.
 *
 * For the staging flag panel alone, which has to show both answers to be worth
 * opening — hence a named accessor rather than exporting the record, which
 * stays private for the reason above. Anything deciding whether to render a
 * feature wants `useFeatureFlag`.
 */
export function buildFlagValue(flag: FeatureFlag): boolean {
  return FEATURE_FLAGS[flag]
}

/** Whether a feature is built and shown. */
export function useFeatureFlag(flag: FeatureFlag): boolean {
  return resolve(flag)
}

/** The same answer outside React — for loaders, guards and plain functions. */
export function isFeatureEnabled(flag: FeatureFlag): boolean {
  return resolve(flag)
}
