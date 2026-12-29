import { createFileRoute } from '@tanstack/react-router'
import { PostsFoldingHarness } from './page'

/**
 * TEMPORARY — a design harness for CON-640 (an original and its adaptations
 * in the posts list), not a product route. Outside `_authenticated` and the
 * auth probe in `__root.tsx`, so it renders with the API down. Lives on
 * `design/posts-folding` only.
 */
export const Route = createFileRoute('/design/posts-folding/')({
  component: PostsFoldingHarness,
})
