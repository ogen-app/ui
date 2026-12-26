import { createFileRoute } from '@tanstack/react-router'
import ConnectLinkDonePage from './page'

/**
 * Where a connect link ends (CON-616): the account is connected, or every page
 * the sign-in reached already was. What happened is read from the server for
 * fifteen minutes after — not from the address, whose `?already=1` the
 * callback adds but which says nothing the result doesn't say better.
 */
export const Route = createFileRoute('/connect/$token/done/')({
  component: ConnectLinkDonePage,
})
