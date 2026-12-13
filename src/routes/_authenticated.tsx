import { createFileRoute, Outlet } from '@tanstack/react-router'
import { SidebarProvider, SidebarInset } from '@/components/ui/sidebar'
import { AppSidebar } from '@/components/layout/AppSidebar'
import { AnnouncementFrame } from '@/components/layout/AnnouncementRibbon'
import { UploadTracker } from '@/components/uploads/UploadTracker'
import { RightSidebar } from '@/components/layout/RightSidebar'
import { TopBar } from '@/components/layout/TopBar'
import { ShortcutsSheet } from '@/components/layout/ShortcutsSheet'
import { FeedbackSheet } from '@/components/feedback/FeedbackSheet'
import { FeedbackPromptCard } from '@/components/feedback/FeedbackPromptCard'
import { useShortcuts } from '@/hooks/useShortcuts'
import { useBillingGateWatch } from '@/hooks/useBillingGateWatch'
import { useSettingsStore } from '@/stores/settingsStore'
import { useEventStream } from '@/hooks/useEventStream'
import { useNotificationStream } from '@/hooks/useNotifications'
import { useWorkspaceThread } from '@/hooks/useWorkspaceThread'
import { useViewLocation } from '@/hooks/useAssistantContext'
import { useAssistantUiActions } from '@/hooks/useAssistantUiActions'
import { prefetchReferenceData } from '@/lib/prefetch'

export const Route = createFileRoute('/_authenticated')({
  // Warm the shared reference caches now that we know there is a session —
  // see `lib/prefetch.ts` for why this can't live at module scope.
  loader: () => prefetchReferenceData(),
  component: AuthenticatedLayout,
})

function AuthenticatedLayout() {
  const sidebarCollapsed = useSettingsStore((s) => s.sidebarCollapsed)
  const setSidebarCollapsed = useSettingsStore((s) => s.setSidebarCollapsed)

  // The one place the broadcast stream is opened. Here rather than in `__root`
  // so it can't outlive the session: the auth routes render outside this
  // layout, so logging out unmounts it and closes the connection.
  useEventStream()
  // The durable one, on the same terms and for the same reason (CON-242). Two
  // connections rather than one because they answer different questions: this
  // one replays what was missed, and the bus above deliberately cannot.
  useNotificationStream()
  // The one keyboard listener (CON-394, CON-582): the app's keys, and every
  // screen's, list's and dialog's through `useShortcutHandlers`.
  useShortcuts()
  // A billing gate that closes while the tab is open — a tester's comp ended
  // by an operator (CON-402) — redirects on the stream's refetch, not on the
  // next click.
  useBillingGateWatch()
  // Workspace-level screens talk to the workspace's own assistant thread.
  useWorkspaceThread()
  // And they see the screen: the route is the view context's location.
  useViewLocation()
  // And they can change it: navigate, filter, tick rows, open a smart group.
  useAssistantUiActions()

  return (
    <AnnouncementFrame>
      <SidebarProvider
        open={!sidebarCollapsed}
        onOpenChange={(open) => setSidebarCollapsed(!open)}
        className="min-h-[calc(100svh-var(--announcement-h))]"
      >
        <AppSidebar />
        {/* The bar over the page carries the campaign scope and Ogen. Pages
            size themselves against `--scope-bar-h` as well as the ribbon
            (`PageContainer`). */}
        <SidebarInset className="min-w-0 [--scope-bar-h:3.5rem]">
          <TopBar />
          <Outlet />
        </SidebarInset>
        <RightSidebar />
        <UploadTracker />
        <ShortcutsSheet />
        <FeedbackSheet />
        <FeedbackPromptCard />
      </SidebarProvider>
    </AnnouncementFrame>
  )
}
