import type { Icon } from '@phosphor-icons/react'
import {
  BugIcon,
  HandHeartIcon,
  HeartIcon,
  LightbulbIcon,
  QuestionIcon,
  SmileyIcon,
  SmileyMehIcon,
  SmileySadIcon,
  SmileyWinkIcon,
} from '@phosphor-icons/react'
import type { FeedbackType } from '@/services/api/feedback'

/** The four types, in the sheet's order. */
export const FEEDBACK_TYPES: readonly FeedbackType[] = [
  'bug',
  'idea',
  'question',
  'praise',
]

export const FEEDBACK_TYPE_ICON: Record<FeedbackType, Icon> = {
  bug: BugIcon,
  idea: LightbulbIcon,
  question: QuestionIcon,
  praise: HandHeartIcon,
}

/** The five faces, 1–5, in the order they read. */
export const FACES = ['bad', 'meh', 'good', 'great', 'love'] as const
export type Face = (typeof FACES)[number]

export const FACE_ICON: Record<Face, Icon> = {
  bad: SmileySadIcon,
  meh: SmileyMehIcon,
  good: SmileyIcon,
  great: SmileyWinkIcon,
  love: HeartIcon,
}

/** A rating's face, for the item page's "Rated: Great". */
export function faceOf(rating: number): Face | null {
  return FACES[rating - 1] ?? null
}
