import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'
import ConnectLinkDonePage from './page'

/**
 * Where a connect link ends (CON-616): the account is connected, or every page
 * the sign-in reached already was (`already=1`). What happened is read from
 * the server for fifteen minutes after; the search only picks the words while
 * that read is on its way.
 */
const doneSearchSchema = z.object({
  already: z.union([z.string(), z.number()]).optional(),
})

export const Route = createFileRoute('/connect/$token/done/')({
  validateSearch: doneSearchSchema,
  component: ConnectLinkDonePage,
})
