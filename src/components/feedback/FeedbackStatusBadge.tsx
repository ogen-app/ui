import { StatusBadge, type StatusTone } from '@/components/ui/status-badge'
import type { FeedbackStatus } from '@/services/api/feedback'

const TONE: Record<FeedbackStatus, StatusTone> = {
  new: 'neutral',
  in_review: 'attention',
  backlog: 'progress',
  in_development: 'progress',
  done: 'positive',
  rejected: 'neutral',
  duplicate: 'neutral',
}

/**
 * A status as the tester reads it. The words are the API's (`status_label`),
 * which differ by type — "Fixed" for a bug, "Shipped" for an idea — so the
 * ui only picks the dot.
 */
export function FeedbackStatusBadge({
  status,
  label,
}: {
  status: FeedbackStatus
  label: string
}) {
  return <StatusBadge label={label} tone={TONE[status] ?? 'neutral'} />
}
