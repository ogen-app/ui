import { createFileRoute } from '@tanstack/react-router'
import { FeedbackItemPage } from '@/components/feedback/FeedbackItemPage'

/**
 * One item of Your feedback (CON-602). Where a `feedback.reply` or
 * `feedback.status` notification links, and the sent toast's View.
 */
export const Route = createFileRoute('/_authenticated/feedback/$feedbackId')({
  component: FeedbackItemPage,
})
