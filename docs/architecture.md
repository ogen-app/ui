# Front-End Architecture

The Ogen UI is a decoupled React 18 + TypeScript single-page app built with
Vite. It talks to the Go API over app-relative `/api` requests and holds no
server state of its own beyond caches. This document maps how it is put
together; for _why_ the notable choices were made, see
[`technical-decisions.md`](./technical-decisions.md).

## Stack

| Concern | Choice |
|---|---|
| Framework | React 18.3 + TypeScript, Vite 7 |
| Routing | TanStack Router (file-based, code-generated tree) |
| Server state | TanStack Query |
| Client state | Zustand 5 (with `persist` where needed) |
| Tables | TanStack Table + TanStack Virtual |
| Forms | react-hook-form + Zod 4 |
| Styling | Tailwind CSS v4 (CSS-first, no JS config) + Radix UI + CVA (shadcn "new-york") |
| Rich text | BlockNote |
| Icons | `@phosphor-icons/react` |

Path alias: `@/` → `src/`. Node ≥ 24.15, pnpm (pinned via `packageManager`).

## Source layout

```text
src/
  routes/          File-based routes (see Routing). *.gen.ts is generated.
  components/
    ui/            Radix + CVA primitives (shadcn-style). ~35 components.
    page-primitives/  Page scaffolding: PageContainer/Header/Loader/Error, RailPanel, Explainer.
    layout/        App chrome: AppSidebar, RightSidebar, AppAuth, LiveStatus.
    tables/        VirtualTable engine + postsTable / docsTable + column-width solver.
    forms/         Feature forms (campaign, post, auth) — see Forms.
    assistant/ campaigns/ posts/ content/ brand/ uploads/ workspace-settings/ profile/ settings/
  hooks/           TanStack Query hooks + UI hooks (useOverlay, useShortcuts, useListKeys).
  services/api/    The API client: base + http helpers + one module per resource.
  stores/          Zustand stores (assistant, auth, eventStream, settings, toast, upload).
  lib/             Framework-free domain logic (post status machine, platforms, asset rules).
  types/           Domain types, mirroring the Go models.
  config/          overlayRegistry, zIndex, featureFlags + flagOverrides.
  devtools/        Staging-only: the /flags panel and its marker. Not in a production build.
  index.css        Tailwind theme + tokens (single source of styling truth).
```

## Routing — TanStack Router (file-based)

Routes are generated from `src/routes/` into `src/routeTree.gen.ts` by the
`@tanstack/router-vite-plugin` (`vite.config.ts`). **`routeTree.gen.ts` is
generated — never edit it by hand.**

**The index/page split.** The plugin is configured to ignore `page.tsx`
(`routeFileIgnorePattern`). The convention is: a route module `index.tsx` owns
routing concerns (`createFileRoute`, `beforeLoad` guards, `validateSearch`) and
renders a co-located `page.tsx` that is a pure presentational component. See
`routes/auth/login/index.tsx` (route) vs `routes/auth/login/page.tsx` (JSX).

**Auth is enforced once, at the root.** `routes/__root.tsx`'s `beforeLoad` is the
central gate:

- It probes the session (`checkSession` → one `GET /api/current_user`). A
  network failure surfaces as a `ServerUnavailableError` and redirects to
  `/server-unavailable`; an HTTP 401 is merely "logged out" and redirects to
  `/auth/login?redirect=<href>`. This distinction — server down vs. not
  authenticated — is deliberate (see `services/api/sessions.ts`, `errors.ts`).
- The same probe returns the authenticated user (with its embedded tenant,
  CON-97), which the guard writes into `authStore` on every page load —
  hydrating fresh tabs and healing stale persisted copies.
- It returns `{ auth: { isAuthenticated } }` into the router context.

The `_authenticated.tsx` pathless layout therefore has **no guard of its own** —
it only composes the app chrome (`SidebarProvider`, `AppSidebar`, the `Outlet`,
`RightRail`, `SecondaryNavbar`, `OverlayOutlet`, `UploadTracker`) and registers
the global right-rail section.

**Layout-escape idiom.** A trailing underscore on a path segment breaks a route
out of its parent layout. `campaigns/$campaignId_/posts/$postId.tsx` renders the
post editor fullscreen (no campaign tab bar); `$campaignId_/assets/$assetId.tsx`
does the same for a campaign document. The workspace's copy of that screen
(`assets/$assetId.tsx`) needs no underscore — `/assets` is a destination rather
than a layout, so there is nothing above it to escape.

**URL is the source of truth for tab state.** Active tabs are derived from the
pathname via `useRouterState({ select })` rather than local state (see
`$campaignId.tsx`). Routes normalize their own params — e.g. the calendar
route's `beforeLoad` validates `$anchor`/`$view` and redirects malformed URLs
to the current week.

## Data fetching — TanStack Query

The Query cache is the app's server-state layer. Global defaults
(`src/main.tsx`): `staleTime: 30s`, `refetchOnWindowFocus: false`. Three
reference datasets — campaign types, tags, platforms — are **prefetched at
module load**, before first render.

**Query-key convention.** Keys are module-level `as const` tuples or small
factory functions, co-located in each hook and _exported_ when another hook must
invalidate them:

| Data | Key | Hook |
|---|---|---|
| Campaigns | `["campaigns"]`, `["campaigns", id]` | `useCampaigns` |
| Posts (list) | `["campaigns", campaignId, "posts"]` | `usePosts` |
| Post (editor) | `["post", id]` | `usePost` |
| Assets | `["assets"]`, `["assets", id]` | `useContent` |
| Platforms / Tags / Tenant | `PLATFORMS_KEY` / `TAGS_KEY` / `TENANT_KEY` | respective hooks |
| Zernio | `ZERNIO_HEALTH_KEY` / `ZERNIO_ACCOUNTS_KEY` | `useZernio` |

Note the post list (`["campaigns", id, "posts"]`) and the post editor
(`["post", id]`) are **separate namespaces**; mutations invalidate them
independently.

**Mutations & invalidation.** CRUD hooks pair `useMutation` with `onSuccess`
invalidation. Cross-domain effects are explicit — a Zernio sync invalidates
accounts + health + platforms (`useZernio`); renaming the tenant also writes
the fresh tenant into the auth store for the sidebar (`useTenant`).
`useUpdatePost` is the canonical optimistic update (snapshot in `onMutate`,
roll back in `onError`, invalidate in `onSettled`).

**Polling for async backend work.** Several flows converge to a status the
backend controls, so the UI polls only while it matters:

- **Post publishing** — `usePost` sets `refetchInterval` to 5s _only_ while
  status is `scheduled`, to observe the worker publishing or a cancel landing.
- **Asset processing** — each `UploadRow` polls `["assets", id]` every 2s until
  the status is terminal, then invalidates `["assets"]`.
- **Integration health** — `useZernioHealth` polls every 60s only while
  `degraded`.

**Autosave via the cache as a document store.** `usePost` treats the cached post
as a mutable document: `changeDoc(fn)` clones the cache entry, applies a
mutator, writes it back with `setQueryData`, and debounces a PUT (600ms). A
generation counter guards against a stale flush overwriting a newer edit, and
pending saves flush on unmount. Campaign forms use a parallel autosave
(`campaignBriefForm/shared.ts`, 500ms) built on `form.watch`.

## API service layer — `src/services/api/`

A thin, uniform client. **`base.ts`** exposes `apiUrl(path)`, which prefixes
`VITE_API_URL` (empty by default → relative `/api/...` proxied same-origin).
**`http.ts`** is the shared core: `apiJson<T>()` and `apiVoid()` always send
`credentials: "include"`, JSON-encode bodies, and throw with a per-call fallback
message on non-OK responses. **`errors.ts`** defines `ServerUnavailableError`
(thrown only when `fetch` itself rejects) so the root guard can tell an outage
from a normal HTTP error, and `errorMessage()` surfaces the backend's
`{ error }` body.

One module per resource (`campaigns`, `posts`, `content`, `platforms`, `tags`,
`sessions`, `users`, `tenants`, `zernio`, `uploads`, `images`). A few
diverge from the `http.ts` helpers for good reason:

- **`sessions.ts`** hand-rolls fetch and memoizes the session probe (never
  caching a failure); it maps status ≥ 500 to `ServerUnavailableError`.
- **`uploads.ts`** uses `XMLHttpRequest` to report per-file upload progress and
  supports `AbortSignal`.
- **`zernio.ts`** maps responses to a typed `ZernioError` (known code set +
  `Retry-After` parsing) and treats `202` as success.
- **`images.ts`** enforces a client-side MIME allowlist + 10 MB cap for
  BlockNote image uploads.

> **SaaS model:** the Anthropic/Zernio/Gemini keys are centralized and
> platform-managed (CON-99/104) — this client has **no key-management
> surface** (the former `secrets` module and API-key UI were removed 2026-07).
> Account connection (`zernio` / `useZernio`, per-tenant Zernio profile) stays.
> Tenant isolation is enforced server-side; the client never sends
> `tenant_id` — the tenant it holds (from `GET /api/current_user`) is display
> data only. See [`technical-decisions.md`](./technical-decisions.md) and
> [`onboarding.md`](./onboarding.md).

## State management — Zustand stores (`src/stores/`)

Only UI/session state lives here; anything fetched belongs to Query. All stores
use `devtools`; persisted ones add `persist` with keys centralized in
`constants.ts`.

| Store | Persisted | Holds |
|---|---|---|
| `authStore` | yes (`user` only) | The user mirror of the cookie session; `logout()`. |
| `assistantStore` | no (threads come from the API) | Assistant threads, the active thread, per-thread run status and unread marks. |
| `eventStreamStore` | no | The SSE hub connection and per-subject local-run muting. |
| `toastStore` | no | The imperative toast queue behind `toast(...)`. |
| `settingsStore` | yes (minus transient) | `sidebarCollapsed`, `assistantOpen` (the right rail), `postTab` (the post editor's side tab), last-opened modals, dismissed explainers, asset selections. |
| `uploadStore` | no | In-flight uploads with an `uploading → processing → ready\|partial\|failed` phase machine. |

## Contextual UI: modals and the right sidebar

**Modals and sheets** are plain primitives in `components/ui` (`modal.tsx`,
`sheet.tsx`, `backdrop.tsx`, `screen-overlay.tsx`), rendered by whoever opens
them and layered with `config/zIndex.ts`. There is no registry and no overlay
store — an earlier `overlayRegistry` / `useOverlay` / `OverlayOutlet` system was
removed along with the right rail.

**Right sidebar** (`layout/RightSidebar.tsx`) — one slide-out container on the
right edge, showing one panel at a time. Every panel stays mounted and
cross-fades, so the assistant keeps streaming while something else is on top of
it. Panels that need the route's own data (the post editor's four) are rendered
by the route and portalled into a layer here; the assistant renders in place.
The calendar's settings and unscheduled posts are **not** rail panels: they are
the calendar's own drawer (`campaigns/calendar/CalendarDrawer.tsx`), rendered
by the two calendar pages beside the column and under the bar over the page,
so they never take the assistant's place.
`page-primitives/RailPanel.tsx` is the standard panel chrome
(title/close/actions/footer). Its header is one line in the frame's 56px band
(`CHROME_BAR_H`), solid and ruled off across the panel's width, so its rule
continues the bar over the page; the body scrolls under the line, not into a
fade. A panel with something to say under its title says it as the body's
first row.

The rail holds the assistant and nothing else: `settingsStore.assistantOpen`
is its whole state. What used to open there for one screen lives on that
screen — the post editor's settings, preview, checks, quality and history are
tabs in its side column (`PostSideColumn`, `settingsStore.postTab`). See
[`technical-decisions.md#panel-memory`](./technical-decisions.md#panel-memory).

## Forms — react-hook-form + Zod

Two patterns coexist by design:

1. **Lightweight** (`hooks/useFormValidation.ts`) — a minimal Zod-over-values
   hook, no touched/dirty tracking. Used by the **auth forms** with plain
   `Input`/`Label`. Password rules render live from `PASSWORD_RULES`
   (`lib/auth-validation.ts`), intentionally stricter than the backend.
2. **Full RHF + `ui/form.tsx`** (the shadcn `Form`/`FormField`/`FormItem`/…
   abstraction over `Controller`) — used by the **feature forms** (campaign
   settings, campaign brief, post settings, content-usage). These autosave (see
   Data fetching) rather than submit.

Choose (1) for simple auth-style forms, (2) for feature forms that need the
accessibility wiring and autosave.

## Tables — `components/tables/`

`VirtualTable.tsx` is a generic engine combining TanStack Table (sorting,
filtering, global filter) with TanStack Virtual (row virtualization). Columns
are declared as a `ColumnConfig[]` + an `activeColumns` id-ordering, not raw
column defs. Widths are solved by `hooks/useColumnWidths.ts` (overflow /
fixed / underflow scenarios) and applied via `--col-{id}-width` CSS variables;
sticky headers/footers and sticky edge columns are positioned from those
variables and `config/zIndex.ts`. Concrete tables: `postsTable` and `docsTable`
(assets). Both memoized; cells render as full-height `<Link>`s.

## Styling — Tailwind CSS v4

Styling is **CSS-first**: there is no `tailwind.config.js`. `src/index.css` is
the single source of truth — it declares the fonts (IBM Plex Sans + IBM Plex Mono, both
vendored under `src/assets/fonts`), a `@theme inline` block with a blue-cast
grey OKLCH ramp (`--gray-*`), a teal accent, and semantic tokens
(`--color-primary…senary`, sidebar, table, chart), radii, and shadows. `:root`
maps semantics to the light theme; a `.dark` block exists but is essentially
empty — **dark mode is scaffolded, not implemented.** `lib/styles.ts` exports
`cn()` (`twMerge(clsx(...))`). BlockNote is themed onto these tokens in
`blocknote-theme.css`. Z-index is centralized in `config/zIndex.ts` — apply it
via inline `style={{ zIndex }}` (Tailwind's JIT can't parse a templated
`z-${…}` class).

## Framework-free domain logic — `src/lib/`

Pure modules that encode server rules on the client so the UI can gate actions
without a round-trip. **These mirror specific Go files and must be kept in sync**
(the server remains the source of truth and rejects violations):

- `postStatusMachine.ts` — transitions, action metadata (button/menu labels,
  intent, user-vs-system, transition/schedule/cancel mechanism), transition
  blockers, and the `scheduled_at` edit lock (`canEditScheduledAt`). Mirrors
  `models/post.go` and the schedule-service validation
  (`post_actions/schedule/schedule.go`).
- `platformDictionary.ts` — platform display metadata + `buildPlatformViews()`,
  which partitions post types into allowed/available/unavailable using publisher
  connection state.
- `assetCategory.ts` / `assetStatus.ts` — Content-Bank tab mapping and upload
  validation (size/MIME limits, terminal-status test, badge mapping). Error
  strings match the server's.
- `formatTitle.ts` — the `"Untitled"` fallback used across tables and headers.

## Build & tooling

- **`vite.config.ts`** — plugins: `react`, `svgr` (SVGs import as components),
  `tanstackRouter`, `tailwindcss`. Dev server on **:9002** (HMR clientPort set
  for Docker); optional polling watch gated on `CHOKIDAR_USEPOLLING` for Docker
  bind mounts. `/api` proxies to `API_URL` (default `http://localhost:9001`).
  Prod build uses terser and strips `console.log` only.
- **`package.json` scripts** — `dev`; `build` = `tsc && vite build`
  (type-check gates the build); `preview`; `typecheck`; `lint` = `eslint .`;
  `format` / `format:check` (Prettier); `knip` (report-only).
- **`tsconfig.json`** — strict, `noUnusedLocals/Parameters`,
  `allowImportingTsExtensions` (imports use explicit `.ts`/`.tsx`), `@/*` alias.
- **One image, configured at start (CON-518).** What differs between
  development and production is not compiled in: `docker/entrypoint.sh` writes
  `/env.js` (`window.__OGEN_CONFIG__`) from an allow-list of the container's
  environment — `SENTRY_DSN`, `SENTRY_ENVIRONMENT`, `SENTRY_TRACES_SAMPLE_RATE`,
  `DEV_TOOLS` — and `index.html` loads it before the bundle. Caddy serves it
  `no-store`. `config/runtimeConfig.ts` reads it, falling back to the build's
  `VITE_*` for `pnpm dev` and tests (`public/env.js` is an empty object).
  `DEV_TOOLS=1` turns on the feature-flag overrides and `src/devtools/`; set it
  on the dev service only. See
  [technical-decisions](./technical-decisions.md#staging-flag-overrides).
  Compiled in still: `VITE_APP_RELEASE` (one image is one release) and
  `VITE_API_URL`.

> **Quality tooling:** ESLint (flat config, `eslint.config.js`) and Prettier
> (`.prettierrc`) are configured, stylelint is removed, and CI gates every PR
> into `develop` with typecheck · lint · format · test · build. The reasoning
> behind every line drawn there lives in
> [quality-tooling](./quality-tooling.md).
