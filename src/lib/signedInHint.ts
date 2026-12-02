/**
 * The marketing site's signed-in hint (`ogen_signed_in`).
 *
 * getogen.com shows "Dashboard" instead of "Log in" while this cookie is set
 * on the app's parent domain. The API sets it next to the session cookie, with
 * the session's expiry, and clears it on logout — so a session that simply
 * runs out takes the hint with it. What the API cannot see is a session that
 * ended early (revoked, logged out elsewhere, or a logout whose
 * `DELETE /api/sessions` failed because the session was already gone). The app
 * learns of those itself — the root guard's probe finding nobody, the logout
 * screen — and clears the hint here, so the site stops offering a dashboard
 * that would only show the login page.
 *
 * The domain rule matches the API's (`handlers.SignedInHintDomain`): the host
 * minus its first label, nothing for localhost, an IP or a two-label host.
 */

export const SIGNED_IN_HINT_COOKIE = 'ogen_signed_in'

export function signedInHintDomain(hostname: string): string | null {
  if (/^[\d.]+$/.test(hostname) || hostname.includes(':')) return null
  const dot = hostname.indexOf('.')
  if (dot < 0) return null
  const parent = hostname.slice(dot + 1)
  return parent.includes('.') ? parent : null
}

export function clearSignedInHint(): void {
  const domain = signedInHintDomain(window.location.hostname)
  if (!domain) return
  if (
    !document.cookie
      .split(';')
      .some((c) => c.trim().startsWith(`${SIGNED_IN_HINT_COOKIE}=`))
  )
    return
  document.cookie = `${SIGNED_IN_HINT_COOKIE}=; Domain=${domain}; Path=/; Max-Age=0; SameSite=Lax; Secure`
}
