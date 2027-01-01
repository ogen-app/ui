import type { TFunction } from 'i18next'
import { counted } from '@/lib/intl'
import type { AssistantProposal, ProposalDetails } from '@/types/assistant'

/**
 * The words of the post pack's two offers on a post and its adaptations
 * (CON-642) that sit outside their rows: what each is, its count after the
 * headline, its confirm, and why a target was left out. Drawn by
 * `components/assistant/AdaptationOffers`.
 */
export const ADAPT = 'adapt'
export const CARRY_OVER = 'carry_over'

export function isAdaptationsOffer(card: ProposalDetails | undefined): boolean {
  return card?.action === ADAPT || card?.action === CARRY_OVER
}

/**
 * Whether the offer's own card says a plan's refusal of it (CON-670): a
 * post's adapt or carry-over card drawn from its facts — a row to draw, and
 * not a retry, which is RETRY under the run it follows rather than a card.
 * The store drops the refused reply exactly then, and the card shows the
 * notice exactly then, so a refusal is always said once.
 */
export function saysItsRefusal(
  proposal: Pick<AssistantProposal, 'card' | 'retryOf'>,
): boolean {
  const { card } = proposal
  return (
    !proposal.retryOf &&
    isAdaptationsOffer(card) &&
    !!card?.rows.some((row) => row.adaptation || row.carry)
  )
}

/**
 * "New adaptations", "Carry the change over": the offer's headline, ours
 * rather than the server's summary, which says the count the meta says and
 * stays English in another language.
 */
export function offerTitle(t: TFunction, card: ProposalDetails): string | null {
  if (card.action === ADAPT) return t('assistant.adaptations.adapt.title')
  if (card.action === CARRY_OVER) return t('assistant.adaptations.carry.title')
  return null
}

/** "3 drafts", "2 posts", after the headline. */
export function offerMeta(t: TFunction, card: ProposalDetails): string | null {
  if (!card.count) return null
  if (card.action === ADAPT)
    return t('assistant.adaptations.adapt.meta', counted(card.count))
  if (card.action === CARRY_OVER)
    return t('assistant.adaptations.carry.meta', counted(card.count))
  return null
}

/** "Create 3 drafts", "Apply to 2 posts": the confirm, named in full. */
export function offerVerb(t: TFunction, card: ProposalDetails): string | null {
  if (!card.count) return null
  if (card.action === ADAPT)
    return t('assistant.adaptations.adapt.create', counted(card.count))
  if (card.action === CARRY_OVER)
    return t('assistant.adaptations.carry.apply', counted(card.count))
  return null
}

/**
 * The codes a left-out target's reason is worded for (U6, CON-676): adapt's
 * skips and failures, and a carry-over's skips. Any other — `source_changed`,
 * a carry-over's `edited`, one a later server adds — is named without one.
 */
const WORDED = [
  'account_already_in_piece',
  'reconnect',
  'platform_unavailable',
  'no_source_image',
  'writer_failed',
  'thread_too_long',
  'usage_limit_exceeded',
  'timeout',
  'internal',
  'published',
  'scheduled',
  'not_behind',
  'removed',
] as const
type WordedCode = (typeof WORDED)[number]

export const isWorded = (code: string): code is WordedCode =>
  (WORDED as readonly string[]).includes(code)

/** A left-out target's reason, by code; `null` for a code with no words. */
export function why(t: TFunction, code: string): string | null {
  return isWorded(code) ? t(`assistant.adaptations.why.${code}`) : null
}
