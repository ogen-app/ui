import { createFileRoute } from '@tanstack/react-router'
import { AssistantAdaptationsHarness } from './page'

/**
 * TEMPORARY — a design harness for CON-642 (the post pack on a post and its
 * adaptations), not a product route. Outside `_authenticated` and the auth
 * probe in `__root.tsx`, so it renders with the API down. Lives on
 * `design/assistant-adaptations` only.
 */
export const Route = createFileRoute('/design/assistant-adaptations/')({
  component: AssistantAdaptationsHarness,
})
