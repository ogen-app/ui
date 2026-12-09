import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { PLATFORMS_KEY } from '@/hooks/usePlatforms'
import { ZERNIO_ACCOUNTS_KEY, ZERNIO_HEALTH_KEY } from '@/hooks/useZernio'
import { useFeatureFlag } from '@/config/featureFlags'
import { landSavedPost } from '@/lib/postCache'
import { postKey } from '@/hooks/usePost'
import type { Post } from '@/types/posts'
import type { Platform } from '@/types/campaigns'
import { ZernioError, type TelegramAccount } from '@/types/integrations'
import {
  connectTelegramChat,
  getTelegramCodeState,
  getTelegramConnectInfo,
  startTelegramCode,
} from '@/services/api/zernio'
import {
  listTelegramTopics,
  liveEditPost,
  unpublishPost,
} from '@/services/api/posts'

/**
 * Telegram's own calls (CON-589): its connect, which is no sign-in, and what a
 * published Telegram post can still do. Everything here sits behind the
 * `telegram` flag, which is also what keeps the dictionary entry — and so
 * every screen that would call these — out of the app while it is off.
 */

const TELEGRAM_INFO_KEY = ['zernio', 'telegram', 'info'] as const

/** How often the dialog asks whether the bot has the code yet. */
export const TELEGRAM_CODE_POLL_MS = 3_000

/** The bot a chat makes an admin. Asked once, when the dialog opens. */
export function useTelegramConnectInfo(enabled: boolean) {
  const flag = useFeatureFlag('telegram')
  return useQuery({
    queryKey: TELEGRAM_INFO_KEY,
    queryFn: getTelegramConnectInfo,
    enabled: flag && enabled,
    staleTime: Infinity,
  })
}

/** How often, and how many times, the lists are asked again after a connect. */
const LISTED_POLL_MS = 2_000
const LISTED_POLLS = 8

/**
 * A connect lands an account the sync mirrors a moment later, so every list
 * that shows accounts is asked again — the same three the OAuth landing does —
 * and asked again every couple of seconds until the platforms list carries
 * the new chat, for about fifteen seconds at most. On the query client rather
 * than the dialog, which closes on success: the asking outlives it.
 */
function refreshUntilListed(
  qc: ReturnType<typeof useQueryClient>,
  account: Pick<TelegramAccount, 'id'>,
) {
  let polls = 0
  const ask = () => {
    void qc.invalidateQueries({ queryKey: PLATFORMS_KEY })
    void qc.invalidateQueries({ queryKey: ZERNIO_ACCOUNTS_KEY })
    void qc.invalidateQueries({ queryKey: ZERNIO_HEALTH_KEY })
  }
  const listed = () =>
    (qc.getQueryData<Platform[]>(PLATFORMS_KEY) ?? []).some((p) =>
      p.publishers?.some((pub) =>
        pub.accounts.some((a) => a.id === account.id),
      ),
    )
  ask()
  const timer = window.setInterval(() => {
    polls += 1
    if (listed() || polls > LISTED_POLLS) {
      clearInterval(timer)
      return
    }
    ask()
  }, LISTED_POLL_MS)
}

/** Connects a public channel or group by its @username. */
export function useConnectTelegramChat() {
  const qc = useQueryClient()
  return useMutation({
    // The dialog words every refusal next to the field it is about.
    meta: { errorToast: false },
    mutationFn: connectTelegramChat,
    onSuccess: (account) => refreshUntilListed(qc, account),
  })
}

/** Mints a one-time code for a private chat. */
export function useStartTelegramCode() {
  return useMutation({
    meta: { errorToast: false },
    mutationFn: startTelegramCode,
  })
}

/**
 * Polls a code until the bot has it, every few seconds while `id` is set.
 * Settled answers (connected, or the 410 for an expired code) stop the poll;
 * a connected one refreshes the account lists.
 */
export function useTelegramCodeState(id: string | null) {
  const qc = useQueryClient()
  return useQuery({
    queryKey: ['zernio', 'telegram', 'code', id] as const,
    queryFn: async () => {
      const state = await getTelegramCodeState(id as string)
      if (state.status === 'connected' && state.account)
        refreshUntilListed(qc, state.account)
      return state
    },
    enabled: !!id,
    // A 503 or a dropped request is a missed check, not an answer: retried,
    // and the poll carries on. Expiry (410) and a settled status end it.
    retry: (count, err) => !codeExpired(err) && count < 2,
    refetchInterval: (query) =>
      codeExpired(query.state.error) ||
      (query.state.data && query.state.data.status !== 'pending')
        ? false
        : TELEGRAM_CODE_POLL_MS,
    // A tab in the background keeps polling: the user is in Telegram.
    refetchIntervalInBackground: true,
    gcTime: 0,
  })
}

function codeExpired(err: unknown): boolean {
  return err instanceof ZernioError && err.code === 'telegram_code_expired'
}

/** Topics this workspace has posted to on a supergroup account. */
export function useTelegramTopics(accountId: string | undefined) {
  const flag = useFeatureFlag('telegram')
  return useQuery({
    queryKey: ['telegram', 'topics', accountId] as const,
    queryFn: () => listTelegramTopics(accountId as string),
    enabled: flag && !!accountId,
    staleTime: 60_000,
  })
}

/**
 * Lands a post the server changed in its chat: on the open editor's own read,
 * which is what the page draws, and on the lists that show it.
 */
function landLivePost(qc: ReturnType<typeof useQueryClient>, post: Post) {
  qc.setQueryData(postKey(post.id), post)
  return landSavedPost(qc, post)
}

/** Edits the text of a published Telegram post in its chat. */
export function useLiveEdit() {
  const qc = useQueryClient()
  return useMutation({
    // Worded by the editor's live-edit bar, next to the text it refused.
    meta: { errorToast: false },
    mutationFn: ({ id, content }: { id: string; content: string }) =>
      liveEditPost(id, content),
    onSuccess: (post) => landLivePost(qc, post),
  })
}

/** Deletes a published Telegram post from its chat. */
export function useUnpublishPost() {
  const qc = useQueryClient()
  return useMutation({
    meta: { errorToast: false },
    mutationFn: unpublishPost,
    onSuccess: (post) => landLivePost(qc, post),
  })
}
