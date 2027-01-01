import { createFileRoute } from '@tanstack/react-router'
import { AnalyticsAcrossHarness } from './page'

/**
 * TEMPORARY — a design harness for CON-641 (a message's analytics), not a
 * product route. Outside `_authenticated` and the auth probe in
 * `__root.tsx`, so it renders with the API down. Lives on
 * `design/analytics-across` only.
 */
export const Route = createFileRoute('/design/analytics-across/')({
  component: AnalyticsAcrossHarness,
})
