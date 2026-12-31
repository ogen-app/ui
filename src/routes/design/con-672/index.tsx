import { createFileRoute } from '@tanstack/react-router'
import { Con672Harness } from './page'

/** TEMPORARY — the CON-672 screenshots' harness. Never on develop. */
export const Route = createFileRoute('/design/con-672/')({
  component: Con672Harness,
})
