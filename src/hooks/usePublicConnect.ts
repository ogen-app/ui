import { useMutation, useQuery } from '@tanstack/react-query'
import {
  getConnectInviteResult,
  getPublicPending,
  markConnectInviteOpened,
  previewConnectInvite,
  selectPublicPending,
  startConnectInvite,
} from '@/services/api/publicConnect'

/**
 * A connect link's own pages (CON-616), with no login. Each read is one shot
 * (`retry: false`): the failure that matters is the 410 every unusable link
 * gets, and retrying it only slows the "this link no longer works" page down.
 */

export function useConnectInvitePreview(token: string) {
  return useQuery({
    queryKey: ['publicConnect', token, 'preview'],
    queryFn: () => previewConnectInvite(token),
    retry: false,
    staleTime: 60_000,
  })
}

/** `enabled`: the picker asks only once a pick may have connected. */
export function useConnectInviteResult(token: string, enabled = true) {
  return useQuery({
    queryKey: ['publicConnect', token, 'result'],
    queryFn: () => getConnectInviteResult(token),
    enabled,
    retry: false,
  })
}

/** Not cached: the session is single-use, and a Back button must not show spent pages. */
export function usePublicPending(token: string, sessionId: string) {
  return useQuery({
    queryKey: ['publicConnect', token, 'pending', sessionId],
    queryFn: () => getPublicPending(token, sessionId),
    enabled: !!sessionId,
    retry: false,
    staleTime: 0,
    gcTime: 0,
  })
}

export function useMarkConnectInviteOpened() {
  return useMutation({
    // Bookkeeping for the sender's list; the visitor has nothing to do about a
    // failure, so nothing is shown.
    meta: { errorToast: false },
    mutationFn: (token: string) => markConnectInviteOpened(token),
  })
}

export function useStartConnectInvite() {
  return useMutation({
    // The page words the refusal in place, beside the button pressed.
    meta: { errorToast: false },
    mutationFn: (token: string) => startConnectInvite(token),
  })
}

export function useSelectPublicPending(token: string, sessionId: string) {
  return useMutation({
    meta: { errorToast: false },
    mutationFn: (targetId: string) =>
      selectPublicPending(token, sessionId, targetId),
  })
}
