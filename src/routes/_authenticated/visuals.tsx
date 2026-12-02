import { createFileRoute, redirect, useRouter } from '@tanstack/react-router'
import { VisualStudio } from '@/components/visuals/VisualStudio'
import { isFeatureEnabled } from '@/config/featureFlags'

/**
 * `/visuals` — the visual studio (CON-132 POC). Nothing links here yet: the
 * concept is tested in isolation before it earns an entry in the post editor.
 *
 * The studio is a full-screen layer over the app, not a page in its frame, so
 * closing it goes back to wherever it was opened from.
 */
export const Route = createFileRoute('/_authenticated/visuals')({
  beforeLoad: () => {
    if (!isFeatureEnabled('image-templates'))
      throw redirect({ to: '/campaigns' })
  },
  component: VisualsRoute,
})

function VisualsRoute() {
  const router = useRouter()
  const close = () => {
    if (window.history.length > 1) router.history.back()
    else void router.navigate({ to: '/campaigns' })
  }
  return <VisualStudio onClose={close} />
}
