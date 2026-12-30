import { createFileRoute } from '@tanstack/react-router'
import { PostAdaptationsHarness } from './page'

/**
 * TEMPORARY — a design harness for CON-639 (the post screen's original and
 * adaptations), not a product route. Outside `_authenticated` and the auth
 * probe in `__root.tsx`, so it renders with the API down. Lives on
 * `design/post-adaptations` only.
 */
export const Route = createFileRoute('/design/post-adaptations/')({
  component: PostAdaptationsHarness,
})
