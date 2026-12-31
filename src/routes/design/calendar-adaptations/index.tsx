import { createFileRoute } from '@tanstack/react-router'
import { CalendarAdaptationsHarness } from './page'

/**
 * TEMPORARY — a design harness for CON-637 (an original and its adaptations
 * on the calendars), not a product route. Outside `_authenticated` and the
 * auth probe in `__root.tsx`, so it renders with the API down. Lives on
 * `design/calendar-adaptations` only.
 */
export const Route = createFileRoute('/design/calendar-adaptations/')({
  component: CalendarAdaptationsHarness,
})
