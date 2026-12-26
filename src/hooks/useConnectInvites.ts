import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  createConnectInvite,
  dismissConnectInvite,
  extendConnectInvite,
  getConnectInvite,
  getConnectInviteLink,
  listConnectInvites,
  resendConnectInvite,
  revokeConnectInvite,
} from '@/services/api/connectInvites'
import type { CreateConnectInvite } from '@/types/connectInvites'

/**
 * Every connect-link query (CON-616) — the lists and each link's details.
 * Exported because a link changes from outside this screen: its recipient
 * opens it, signs in, connects (the events bus and the notification stream
 * invalidate it, `lib/eventRouting`, `notificationStreamStore`).
 */
export const CONNECT_INVITES_KEY = ['connectInvites'] as const

const listKey = (all: boolean) =>
  [...CONNECT_INVITES_KEY, 'list', all ? 'all' : 'recent'] as const

export const connectInviteKey = (id: string) =>
  [...CONNECT_INVITES_KEY, 'detail', id] as const

/**
 * The workspace's links. Owner-only on the server, so `enabled` is the
 * caller's owner check — a member never fires a request that would 403, the
 * same as `useWorkspaceInvitations`.
 */
export function useConnectInvites(enabled: boolean, all = false) {
  return useQuery({
    queryKey: listKey(all),
    queryFn: () => listConnectInvites(all),
    enabled,
    staleTime: 30_000,
  })
}

/** One link and its timeline, for the details dialog. */
export function useConnectInvite(id: string | null) {
  return useQuery({
    queryKey: connectInviteKey(id ?? ''),
    queryFn: () => getConnectInvite(id as string),
    enabled: !!id,
  })
}

function useInvalidating<TArgs, TResult>(
  fn: (args: TArgs) => Promise<TResult>,
) {
  const qc = useQueryClient()
  return useMutation({
    // Every caller words the refusal itself — a 409's code is not a sentence,
    // and the form answers its own inline, next to what the user typed.
    meta: { errorToast: false },
    mutationFn: fn,
    onSettled: () => qc.invalidateQueries({ queryKey: CONNECT_INVITES_KEY }),
  })
}

export function useCreateConnectInvite() {
  return useInvalidating((body: CreateConnectInvite) =>
    createConnectInvite(body),
  )
}

export function useResendConnectInvite() {
  return useInvalidating((id: string) => resendConnectInvite(id))
}

export function useExtendConnectInvite() {
  return useInvalidating((id: string) => extendConnectInvite(id, 7))
}

export function useRevokeConnectInvite() {
  return useInvalidating((id: string) => revokeConnectInvite(id))
}

export function useDismissConnectInvite() {
  return useInvalidating((id: string) => dismissConnectInvite(id))
}

/**
 * The link's URL, fetched on demand to copy: the list never carries it, since
 * only its sealed copy is kept and opening it is an owner's deliberate act.
 */
export function useCopyConnectInviteLink() {
  return useMutation({
    meta: { errorToast: false },
    mutationFn: async (id: string) => {
      const url = await getConnectInviteLink(id)
      // No Clipboard API outside a secure context: a failure, not a success
      // that left the clipboard as it was.
      if (!navigator.clipboard) throw new Error('Clipboard API unavailable')
      await navigator.clipboard.writeText(url)
      return url
    },
  })
}
