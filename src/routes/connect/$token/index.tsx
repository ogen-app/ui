import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'
import ConnectLinkLandingPage from './page'

/**
 * A connect link (CON-616): whoever owns a social account opens it, with no
 * Ogen login, to connect that account to a workspace — or renew one it has.
 *
 * Public, and outside `_authenticated`: `__root.tsx` lets `/connect` through
 * without a session, and the billing and setup redirects leave it alone too
 * (`billingGate`'s `EXEMPT`), so a visitor who happens to be signed in to Ogen
 * sees the same page as one who isn't. Nothing here joins anyone to anything.
 *
 * The search is written by the server's sign-in callback, never trusted for
 * more than choosing what to say.
 */
const connectLinkSearchSchema = z.object({
  /** How the last sign-in ended: `permission`, `wrong_account`, `limit_reached`… */
  error: z.string().optional(),
  /** The sender looking at their own link: it isn't marked opened. */
  preview: z.union([z.string(), z.number()]).optional(),
})

export const Route = createFileRoute('/connect/$token/')({
  validateSearch: connectLinkSearchSchema,
  component: ConnectLinkLandingPage,
})
