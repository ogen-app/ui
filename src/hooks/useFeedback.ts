import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import {
  createFeedback,
  getFeedback,
  getFeedbackConfig,
  listFeedback,
  type FeedbackState,
  type NewFeedback,
} from '@/services/api/feedback'

/**
 * Beta feedback's data layer (CON-602). Everything under `FEEDBACK_KEY` is the
 * tester's own items; a `feedback.*` notification invalidates it all
 * (`notificationStreamStore`), so the menu's count, the list's dots and an
 * open item follow a reply without a reload.
 */
export const FEEDBACK_KEY = ['feedback'] as const
const CONFIG_KEY = ['feedbackConfig'] as const

const PAGE_SIZE = 20

/** The limits and switches; they change with a deploy, not a session. */
export function useFeedbackConfig() {
  return useQuery({
    queryKey: CONFIG_KEY,
    queryFn: getFeedbackConfig,
    staleTime: 10 * 60_000,
  })
}

/**
 * The account menu's number: unread items across the workspace. One row is
 * asked for — the counts come with any page.
 */
export function useFeedbackUnread(): number {
  const { data } = useQuery({
    queryKey: [...FEEDBACK_KEY, 'counts'],
    queryFn: () => listFeedback({ limit: 1 }),
    staleTime: 60_000,
    select: (page) => page.counts.unread,
  })
  return data ?? 0
}

export function useFeedbackList(state: FeedbackState) {
  return useInfiniteQuery({
    queryKey: [...FEEDBACK_KEY, 'list', state],
    queryFn: ({ pageParam }) =>
      listFeedback({ state, cursor: pageParam, limit: PAGE_SIZE }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  })
}

/**
 * One item. Reading it marks it seen on the server, so the list's dot and
 * the menu's count are refetched once it has loaded.
 */
export function useFeedbackItem(id: string) {
  const queryClient = useQueryClient()
  return useQuery({
    queryKey: [...FEEDBACK_KEY, 'item', id],
    queryFn: async () => {
      const item = await getFeedback(id)
      void queryClient.invalidateQueries({
        queryKey: FEEDBACK_KEY,
        predicate: (q) => q.queryKey[1] !== 'item',
      })
      return item
    },
  })
}

export function useSendFeedback() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: NewFeedback) => createFeedback(input),
    // The sheet says what went wrong in place; no app-wide error toast.
    meta: { errorToast: false },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: FEEDBACK_KEY })
    },
  })
}
