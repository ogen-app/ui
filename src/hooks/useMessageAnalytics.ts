import { useEffect, useRef } from 'react'
import {
  keepPreviousData,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import {
  envelopeUnavailable,
  fetchMessagePerformers,
  fetchMessagesGrid,
  fetchPieceStats,
  type AnalyticsWindowQuery,
} from '@/services/api/analytics'
import { ApiError } from '@/services/api/errors'
import { canonicalPlatforms, platformsKey } from '@/lib/analyticsPlatformScope'
import type {
  InsightEnvelope,
  MessagePerformersBoard,
  MessagesGrid,
  PieceStats,
} from '@/types/analytics'
import type { PieceSummary } from '@/types/posts'
import { ANALYTICS_PERFORMERS_KEY } from './useAnalyticsPerformers'
import { periodKey } from './useAnalyticsOverview'
import { memberIdsOf, refreshAdaptations } from '@/lib/adaptationsCache'

/**
 * Analytics for a message — an original and its adaptations — rather than one
 * post (CON-641, on CON-635's three reads). The grouping and the sums are the
 * server's: nothing here adds up or groups an analytics row.
 *
 * The four states are the dashboard's, decided the same way: what the server
 * withheld is `isEmpty` (`no_data`) or `isUnavailable` (anything else), never
 * an error to retry.
 */
export type EnvelopeResult<T> = {
  data?: T
  isPending: boolean
  isError: boolean
  isUnavailable: boolean
  isEmpty: boolean
  /**
   * The answer on screen was asked for by date, so its heading names the
   * dates rather than "last N days". The answer's, not the picker's.
   */
  dated?: boolean
}

const asked = (period: AnalyticsWindowQuery) => !!(period.from && period.to)

function states<T>(query: {
  data?: InsightEnvelope<T>
  isPending: boolean
  isError: boolean
}): EnvelopeResult<T> {
  const envelope = query.data
  const withheld = envelope ? envelopeUnavailable(envelope) : false
  return {
    data: envelope && !withheld ? (envelope.data ?? undefined) : undefined,
    isPending: query.isPending,
    isError: query.isError,
    isUnavailable: withheld && envelope?.reason !== 'no_data',
    isEmpty: withheld && envelope?.reason === 'no_data',
  }
}

/** A read that answered 404: the set is gone, not failing. */
const isGone = (err: unknown) => err instanceof ApiError && err.status === 404

/**
 * Every message's figures: what a change to any message makes stale — a new
 * original moves the Original tag, a link or unlink changes who is counted —
 * and new numbers from the sweep too.
 */
export const PIECE_ANALYTICS_KEY = ['analytics', 'piece'] as const

export const pieceAnalyticsKey = (pieceId: string) =>
  [...PIECE_ANALYTICS_KEY, pieceId] as const

/**
 * The open post's message measured across its platforms. Enabled only where
 * the card shows; a set unlinked meanwhile (404 `piece_not_found`) is `gone`,
 * which the card treats as nothing to show — and the open post's message is
 * read again (CON-675), so the rest of the screen stops drawing it in the
 * set. Its message fields only (`refreshAdaptations`): a refetch of the whole
 * post would land over words the author hasn't saved yet.
 */
export function usePieceAnalytics(
  piece: PieceSummary | null | undefined,
  enabled: boolean,
  open?: { postId: string; campaignId: string },
): EnvelopeResult<PieceStats> & { gone: boolean } {
  const qc = useQueryClient()
  const query = useQuery({
    queryKey: pieceAnalyticsKey(piece?.id ?? ''),
    queryFn: () => fetchPieceStats(piece!),
    enabled: enabled && !!piece,
    staleTime: 5 * 60_000,
    retry: (count, err) => !isGone(err) && count < 2,
  })
  const gone = query.isError && isGone(query.error)
  const openPostId = open?.postId
  const campaignId = open?.campaignId
  const pieceId = piece?.id
  // The members as they were, read once the set is found gone.
  const members = gone ? memberIdsOf(piece).join(',') : ''
  // Once per set gone: the refresh invalidates this query too, and its
  // refetch clears the error while it runs, so `gone` goes false and true
  // again — with a slow or failed post read that would ask over and over.
  const recovered = useRef<string | null>(null)
  useEffect(() => {
    if (!gone || !openPostId || !campaignId || !pieceId) return
    if (recovered.current === pieceId) return
    recovered.current = pieceId
    void refreshAdaptations(qc, {
      campaignId,
      memberIds: members ? members.split(',') : [],
      openPostId,
    })
  }, [gone, openPostId, campaignId, pieceId, members, qc])
  return { ...states(query), isError: query.isError && !gone, gone }
}

/**
 * The performers board by message (`group=message`). `group` is in the key
 * beside the post board's own, so the two answers never stand in for each
 * other; `by` is not, since a message ranks on interactions only.
 */
export function analyticsMessagePerformersKey(
  period: AnalyticsWindowQuery,
  platforms: readonly string[] = [],
  campaignId = '',
) {
  return [
    ...ANALYTICS_PERFORMERS_KEY,
    periodKey(period),
    'message',
    platformsKey(platforms),
    campaignId,
  ] as const
}

export function useAnalyticsMessagePerformers(
  period: AnalyticsWindowQuery,
  /** Zernio slugs to narrow to; empty for every platform. */
  platforms: readonly string[],
  campaignId: string | undefined,
  enabled: boolean,
): EnvelopeResult<MessagePerformersBoard> & { platforms: readonly string[] } {
  const scope = canonicalPlatforms(platforms)
  const query = useQuery({
    queryKey: analyticsMessagePerformersKey(period, scope, campaignId),
    queryFn: async () => ({
      platforms: scope,
      dated: asked(period),
      envelope: await fetchMessagePerformers({
        ...period,
        platforms: scope,
        campaignId,
      }),
    }),
    enabled,
    staleTime: 5 * 60_000,
    retry: 2,
    placeholderData: keepPreviousData,
  })
  return {
    ...states({ ...query, data: query.data?.envelope }),
    platforms: query.data?.platforms ?? scope,
    dated: query.data?.dated ?? false,
  }
}

export const analyticsMessagesKey = (
  period: AnalyticsWindowQuery,
  campaignId: string,
) => ['analytics', 'messages', periodKey(period), campaignId] as const

/**
 * A campaign's messages against its platforms. Only a campaign has one: off
 * without a campaign. The platform filter doesn't reach it — the columns are
 * the platforms.
 */
export function useAnalyticsMessages(
  period: AnalyticsWindowQuery,
  campaignId: string | undefined,
): EnvelopeResult<MessagesGrid> {
  const query = useQuery({
    queryKey: analyticsMessagesKey(period, campaignId ?? ''),
    queryFn: async () => ({
      dated: asked(period),
      envelope: await fetchMessagesGrid({ ...period, campaignId: campaignId! }),
    }),
    enabled: !!campaignId,
    staleTime: 5 * 60_000,
    retry: 2,
    // The last answer stays up over another period, never over another
    // campaign: its links would open that campaign's posts under this one.
    placeholderData: (previous, previousQuery) =>
      previousQuery?.queryKey[3] === campaignId ? previous : undefined,
  })
  return {
    ...states({ ...query, data: query.data?.envelope }),
    dated: query.data?.dated ?? false,
  }
}
