import { useEffect } from 'react'
import { useRouter } from '@tanstack/react-router'
import {
  addSourceSearch,
  connectSearch,
  destinationFor,
  isDashboard,
  searchCampaign,
  searchFromFilter,
  type UIAction,
} from '@/lib/assistantUiActions'
import { offeredPeriod } from '@/lib/analyticsWindow'
import { searchFromWindow, type AnalyticsSearch } from '@/lib/analyticsSearch'
import { setUiActionApplier } from '@/stores/assistantStore'
import { useViewContextStore } from '@/stores/viewContextStore'
import {
  useAnalyticsHighlightStore,
  windowControls,
} from '@/stores/analyticsHighlightStore'

/**
 * Lets the assistant drive the screen (CON-450, D5). The store applies a
 * turn's `ui_action`s when it completes, through what this registers: the
 * router does the navigating, and a list picks up a selection or a smart group
 * itself (`viewContextStore.request`), because those are its own state.
 * Mounted once, in the authenticated layout.
 */
export function useAssistantUiActions() {
  const router = useRouter()

  useEffect(() => {
    const go = (to: string, params: Record<string, string>, search?: object) =>
      // The destination is a route template from `lib/assistantUiActions`,
      // checked against the router's tree at runtime rather than by type.
      router.navigate({ to, params, search } as never)

    setUiActionApplier({
      apply: async (action: UIAction, report?: (count: number) => void) => {
        const before = router.state.location.href
        const destination = destinationFor(action)
        switch (action.type) {
          case 'navigate': {
            if (!destination) return undefined
            const windowed =
              Boolean(action.window) && isDashboard(action.screen)
            // A navigate to a dashboard may carry the window it opens on
            // (CON-479): "Opened Analytics · last 90 days".
            await go(
              destination.to,
              destination.params,
              windowed && action.window
                ? searchFromWindow({
                    ...offeredPeriod(action.window),
                    campaignId: searchCampaign(action),
                  })
                : undefined,
            )
            if (windowed)
              useAnalyticsHighlightStore
                .getState()
                .mark(windowControls(action.changed))
            return before
          }
          case 'set_filter':
            if (!destination) return undefined
            await go(
              destination.to,
              destination.params,
              searchFromFilter(action.filter ?? ''),
            )
            // The list says the filter was the assistant's until it changes.
            useViewContextStore
              .getState()
              .markAssistantFilter(
                action.filter
                  ? { screen: action.screen, filter: action.filter }
                  : null,
              )
            return before
          case 'set_window': {
            if (!destination || !action.window) return undefined
            // The window's dates are what the dashboard resolved its period
            // to; when they haven't moved, the period stays the preset.
            const shown = useViewContextStore.getState().page?.window
            const here = router.state.location.search as AnalyticsSearch
            const same =
              shown &&
              shown.from === action.window.from &&
              shown.to === action.window.to
            // The dashboard the window lands on, the workspace's or a
            // campaign's tab, as the address bar spells it.
            const landing = router.buildLocation({
              to: destination.to,
              params: destination.params,
            } as never).pathname
            const samePage =
              router.state.location.pathname.replace(/\/$/, '') ===
              landing.replace(/\/$/, '')
            await go(
              destination.to,
              destination.params,
              searchFromWindow(
                {
                  ...offeredPeriod(action.window),
                  campaignId: searchCampaign(action),
                  // The board's "each message" is the page's, not the
                  // window's: kept on the dashboard it is set on (CON-641).
                  group: samePage ? here.group : undefined,
                },
                // A preset other than the one shown is a different period,
                // even over the same dates: "last 7 days" moves, a range
                // doesn't.
                same &&
                  (!action.window.preset ||
                    action.window.preset === here.window) &&
                  samePage
                  ? { window: here.window, from: here.from, to: here.to }
                  : undefined,
              ),
            )
            // The bar tints what moved; the user's next touch clears it.
            useAnalyticsHighlightStore
              .getState()
              .mark(windowControls(action.changed))
            return before
          }
          case 'open_connect':
            if (!destination || !action.connect) return undefined
            await go(
              destination.to,
              destination.params,
              connectSearch(action.connect),
            )
            return before
          case 'open_add_source':
            // The way in it names, or the menu offering both; the file or the
            // link is always the user's to give.
            if (!destination) return undefined
            await go(
              destination.to,
              destination.params,
              addSourceSearch(
                router.buildLocation({
                  to: destination.to,
                  params: destination.params,
                } as never).pathname,
                router.state.location,
                action.via,
              ),
            )
            return before
          case 'select':
          case 'open_saved_view': {
            // The list has to be on screen to pick the request up.
            const here = useViewContextStore.getState().location.screen
            if (destination && here !== action.screen) {
              await go(destination.to, destination.params)
            }
            useViewContextStore.getState().ask(action, report)
            return before
          }
        }
      },
      restore: async (href: string, action: UIAction) => {
        // Ticked rows are the list's own state, not the address, so the list
        // is asked to clear them *before* the address moves: while it is
        // still mounted to take the request up. If it isn't, leaving the
        // screen drops the request (`setLocation`).
        if (action.type === 'select' && action.selection) {
          useViewContextStore.getState().ask({
            ...action,
            selection: { kind: action.selection.kind, ids: [] },
          })
        }
        if (action.window) useAnalyticsHighlightStore.getState().clear()
        if (action.type === 'set_filter')
          useViewContextStore.getState().markAssistantFilter(null)
        await router.navigate({ href } as never)
      },
    })
    return () => setUiActionApplier(null)
  }, [router])
}
