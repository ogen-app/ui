import { createFileRoute } from '@tanstack/react-router'
import { FeedbackListPage } from '@/components/feedback/FeedbackListPage'

/** Your feedback (CON-602): what the tester has sent, and the replies. */
export const Route = createFileRoute('/_authenticated/feedback/')({
  component: FeedbackListPage,
})
