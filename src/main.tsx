import { StrictMode, Suspense, lazy } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider, createRouter } from '@tanstack/react-router'
import { QueryClientProvider } from '@tanstack/react-query'
import { ErrorBoundary } from '@sentry/react'
import { queryClient } from './lib/queryClient'
import { routeTree } from './routeTree.gen'
import { Toaster } from './components/ui/toaster'
import { helpPageOf, type HelpPage } from './lib/helpTopics'
import { useHelpStore } from './stores/helpStore'
import { LocaleSwitchOverlay } from './components/layout/LocaleSwitchOverlay'
import { AppErrorFallback } from './components/layout/AppErrorFallback'
import { FLAG_IDS } from './config/featureFlags'
import { DEV_TOOLS, bootstrapFlagOverrides } from './config/flagOverrides'
import { bootstrapAnalyticsDemo } from './services/api/analytics.demo'
import { initTelemetry } from './observability/sentry'
import { installConsoleErrorBuffer } from './lib/feedbackContext'
import { bootstrapLocale } from './stores/localeStore'
import './i18n'
import './index.css'

// Before `createRouter`, deliberately: this strips `?lang=` from the address
// bar, and the router reads `window.location` as it is constructed. It also
// puts the switching screen up synchronously when the resolved language isn't
// the bundled one, so the first paint is the loader rather than a flash of
// English. See `stores/localeStore.ts`.
bootstrapLocale()

// Also before `createRouter`, and for the same two reasons: `?ff=` is stripped
// from the address bar the router is about to read, and a flag forced by the
// link has to be in force before the first `beforeLoad` guard consults one.
// Does nothing unless the deploy turns dev tools on. See `config/flagOverrides.ts`.
bootstrapFlagOverrides(FLAG_IDS)

// `?analytics=demo` — simulated numbers for the dashboard on a machine that
// measures nothing. Stripped here for the same reason, and does nothing in
// production. See `services/api/analytics.demo.ts`.
bootstrapAnalyticsDemo()

// Design harness (design/connect-links branch only, never develop): the
// connect-link screens answered from fixtures, on /design/* and with ?design.
if (
  import.meta.env.DEV &&
  (window.location.pathname.startsWith('/design/') ||
    window.location.search.includes('design'))
) {
  const { installConnectLinksStub } = await import('./design/connectLinksStub')
  installConnectLinksStub()
}

// Only ever mounted on the dev deploy and in dev: with `DEV_TOOLS` off the
// marker's chunk is never fetched.
const OverrideMarker = DEV_TOOLS
  ? lazy(() => import('./devtools/OverrideMarker'))
  : () => null

// Reference-data prefetching moved to the authenticated layout's loader — at
// module scope it fired before the session probe and 401'd on the login page.
// See `lib/prefetch.ts`.

const router = createRouter({
  routeTree,
  context: {
    auth: { isAuthenticated: false },
  },
})

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
  interface StaticDataRouteOption {
    /**
     * The screen this route is, for the help centre (CON-173): the page
     * article Help in the top bar opens here. The deepest match that names one wins
     * (`helpPageOf`).
     */
    help?: HelpPage
  }
}

// The help panel is told which screen is on view rather than asking the router
// from every component that wants it. Every resolved navigation, the first
// included.
router.subscribe('onResolved', () =>
  useHelpStore.getState().setPage(helpPageOf(router.state.matches)),
)

// After `createRouter` so browser-tracing can name transactions by route
// template, and before render so the error boundary and API instrumentation are
// in place for the first paint. A no-op unless the deploy sets `SENTRY_DSN` —
// dev is unaffected. See `observability/sentry.ts`.
initTelemetry(router)
// Before the first render, so an error at start-up can still be sent with
// feedback (CON-602).
installConsoleErrorBuffer()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      {/* App-root error boundary: a React render crash shows a fallback rather
          than a white screen, and is reported to Sentry when telemetry is on.
          The fallback reloads rather than routing, since the router may be what
          broke. */}
      <ErrorBoundary fallback={<AppErrorFallback />}>
        <RouterProvider router={router} />
        <LocaleSwitchOverlay />
        <Suspense fallback={null}>
          <OverrideMarker />
        </Suspense>
      </ErrorBoundary>
      <Toaster />
    </QueryClientProvider>
  </StrictMode>,
)
