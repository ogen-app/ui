import { create } from 'zustand'
import { devtools } from 'zustand/middleware'
import { postKey } from '@/hooks/usePost'
import { FEEDBACK_KEY } from '@/hooks/useFeedback'
import { CONNECT_INVITES_KEY } from '@/hooks/useConnectInvites'
import { PLATFORMS_KEY } from '@/hooks/usePlatforms'
import { ZERNIO_ACCOUNTS_KEY } from '@/hooks/useZernio'
import { i18next } from '@/i18n'
import { channelName } from '@/lib/notifications'
import { toast } from '@/stores/toastStore'
import { queryClient } from '@/lib/queryClient'
import {
  cachedNotifications,
  highestSeq,
  landLiveNotification,
  NOTIFICATIONS_KEY,
} from '@/lib/notificationCache'
import { createStreamConnection } from '@/lib/streamConnection'
import type { StreamConnectionStatus } from '@/lib/streamConnection'
import { streamNotifications } from '@/services/api/notifications'
import type { AppNotification } from '@/types/notifications'

/**
 * The single connection to `GET /api/notifications/stream` (CON-242).
 *
 * A second stream beside `eventStreamStore`, not a topic on the first, and the
 * difference is the point: `/api/events` is an at-most-once invalidation bus
 * that keeps no log, and this one replays. They share their machinery
 * (`lib/streamConnection`) and nothing else.
 *
 * **The stream is never the source of truth here** — the table is, and REST is
 * how it is read. All this connection buys is immediacy: a notification landing
 * on screen the moment it is written rather than at the next refetch. Which is
 * why a drop is not an emergency the way an events-bus drop is: nothing is
 * lost, only late.
 *
 * Held at module scope, subscriber-counted, for the same reasons as the events
 * stream: nothing about a socket belongs to a component, a route change must
 * not drop it, and React must be able to mount its subscriber twice in
 * StrictMode without opening two connections.
 */

type NotificationStreamState = {
  status: StreamConnectionStatus
  /** Consecutive failed attempts, reset to 0 on a successful open. */
  attempts: number
}

export const useNotificationStreamStore = create<NotificationStreamState>()(
  devtools(() => ({ status: 'idle' as StreamConnectionStatus, attempts: 0 }), {
    name: 'notificationStream',
  }),
)

const connection = createStreamConnection({
  open: (signal, hooks) =>
    streamNotifications(
      {
        onOpen: hooks.opened,
        onNotification: (notification) => {
          // A frame can resolve just before a restart aborts the connection and
          // be parsed just after — on a workspace switch that would land the old
          // workspace's row in the new workspace's cache. Same guard as the
          // events stream.
          if (signal.aborted) return
          const isNew = landLiveNotification(queryClient, notification)
          // The one row that is also news about an open screen: the post's
          // first comment failed (CON-360), and its editor would otherwise
          // keep saying "posting in ~1 min" until the next poll.
          if (
            notification.type === 'post.first_comment_failed' &&
            notification.entity_type === 'post' &&
            notification.entity_id
          ) {
            void queryClient.invalidateQueries({
              queryKey: postKey(notification.entity_id),
            })
          }
          // A reply or a status change on the tester's feedback (CON-602):
          // the menu's count, the list's dots and an open item follow it.
          if (notification.type.startsWith('feedback.')) {
            void queryClient.invalidateQueries({ queryKey: FEEDBACK_KEY })
          }
          // A connect link this owner sent changed (CON-616). Sent links
          // follow it, and a link that connected brings its account.
          if (notification.type.startsWith('connect_invite.')) {
            void queryClient.invalidateQueries({
              queryKey: CONNECT_INVITES_KEY,
            })
          }
          if (notification.type === 'connect_invite.connected') {
            void queryClient.invalidateQueries({
              queryKey: ZERNIO_ACCOUNTS_KEY,
            })
            void queryClient.invalidateQueries({ queryKey: PLATFORMS_KEY })
            if (isNew && !notification.read_at) announceConnected(notification)
          }
        },
        onActivity: hooks.activity,
        // Nothing is lost to an announced close here — the cursor below
        // replays whatever landed in the gap — so this buys only the status:
        // a handover that presents as a handover rather than as a drop.
        onRecycle: hooks.recycling,
      },
      signal,
      // Read per attempt, not closed over: the cursor moves with every frame
      // and is thrown away entirely when the tab re-pins to another workspace.
      //
      // Absent only until a tab's first frame lands — `landLiveNotification`
      // seeds the page cache whether or not Activity has ever been opened, so
      // the stream keeps its own cursor from then on without the feed's help.
      // Before that there is nothing to replay *from* and the server reads the
      // silence as "live from now". What makes that safe is `reconcile()`
      // below, not REST-on-mount: a reconnect invalidates the inbox either
      // way, so a row created during a cold gap is fetched rather than pushed.
      // Late, never lost.
      { lastEventId: cursor() ?? undefined },
    ),
  onState: (state) => useNotificationStreamStore.setState(state),
  onOpen: ({ reconnected }) => {
    if (reconnected) reconcile()
  },
})

/**
 * The toast for a connect link that connected (CON-616): the one notice an
 * owner may be sitting in the app waiting for. Only for a frame that is news
 * — a replayed one is a row in Activity, not a moment.
 */
function announceConnected(notification: AppNotification): void {
  const data = notification.data ?? {}
  const account = typeof data.account_name === 'string' ? data.account_name : ''
  const name =
    typeof data.recipient_name === 'string' ? data.recipient_name : ''
  const platform =
    typeof data.platform === 'string' && data.platform
      ? channelName(data.platform)
      : ''
  const key = 'workspaceSettings.connectLinks.toast'
  toast.success(
    account
      ? i18next.t(`${key}.connectedTitle`, { account })
      : i18next.t(`${key}.connectedTitleNoAccount`),
    {
      description: name
        ? i18next.t(`${key}.connectedBody`, { name, platform })
        : i18next.t(`${key}.connectedBodyNoName`, { platform }),
    },
  )
}

/** The highest `seq` this client has been shown, or nothing. */
function cursor(): number | null {
  return highestSeq(cachedNotifications(queryClient))
}

/**
 * Refetch after a gap, *as well as* replaying.
 *
 * Replay is capped at 200 rows, so a long enough absence — a laptop shut over a
 * weekend — comes back with a cursor the server will not fully honour. The
 * replay covers the common short gap instantly; this covers the rest, and the
 * two agree because both are deduped by id on the way into the cache.
 *
 * It is also the *whole* of the catch-up whenever the cursor was absent — a tab
 * that had received no frames before it dropped — which is why this runs on
 * every reconnect rather than only when a cursor was sent.
 *
 * No `flushAllPendingSaves` here, unlike the events bus: nothing in this cache
 * is edited by hand, so there is no in-flight write for a refetch to overwrite.
 */
function reconcile(): void {
  void queryClient.invalidateQueries({ queryKey: NOTIFICATIONS_KEY })
  // A reply that landed in the gap is news for Your feedback too (CON-602).
  void queryClient.invalidateQueries({ queryKey: FEEDBACK_KEY })
}

/**
 * Opens the notification stream (or joins the open one) and returns the
 * release. Mounted once, at the authenticated layout — see
 * `hooks/useNotificationStream`.
 */
export function subscribeToNotifications(): () => void {
  return connection.subscribe()
}

/**
 * Re-open in the workspace this tab now names (CON-147).
 *
 * The switch clears the tab's Query cache, so the cursor goes with it and the
 * new connection is live-only — which is right: the rows it would have replayed
 * belong to the workspace just left.
 */
export function reconnectNotifications(): void {
  connection.restart()
}
