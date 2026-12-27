import { createFileRoute } from '@tanstack/react-router'
import ConnectLinksHarness from './page'

/** Design harness for CON-623 — design branch only. `?state=` picks the screen. */
export const Route = createFileRoute('/design/connect-links/')({
  validateSearch: (raw: Record<string, unknown>) => raw,
  component: ConnectLinksHarness,
})
