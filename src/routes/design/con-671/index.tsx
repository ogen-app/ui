import { createFileRoute } from '@tanstack/react-router'
import { Con671Harness } from './page'

/** TEMPORARY — the CON-671 screenshots' harness. Never on develop. */
export const Route = createFileRoute('/design/con-671/')({
  component: Con671Harness,
})
