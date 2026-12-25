import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'
import ConnectLinkChoosePage from './page'

/**
 * A connect link's picker (CON-616): the sign-in reached several pages, and
 * the account's owner picks one. `c` is the connect session the server's
 * callback stashed the choices on — single-use, fifteen minutes.
 */
const chooseSearchSchema = z.object({
  c: z.string().optional(),
})

export const Route = createFileRoute('/connect/$token/choose/')({
  validateSearch: chooseSearchSchema,
  component: ConnectLinkChoosePage,
})
