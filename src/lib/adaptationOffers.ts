import type { TFunction } from 'i18next'
import { counted } from '@/lib/intl'
import type { ProposalDetails } from '@/types/assistant'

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

/** A left-out target's reason, by code: one this build lacks reads as generic. */
export function why(t: TFunction, code: string): string {
  return t(`assistant.adaptations.why.${code}`, {
    defaultValue: t('assistant.adaptations.why.internal'),
  })
}
