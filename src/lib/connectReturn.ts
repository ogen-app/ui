/**
 * Which network the browser left to connect. The way back names how it went
 * (`connect_error=`) but not on which network, and one refusal reads
 * differently on Pinterest — so the landing asks here. This tab only, and
 * only until it is read.
 */
const CONNECT_PLATFORM_KEY = 'ogen.connect.platform'

export function rememberConnectPlatform(zernioId: string) {
  try {
    sessionStorage.setItem(CONNECT_PLATFORM_KEY, zernioId)
  } catch {
    // Without it the landing uses the generic wording.
  }
}

/** The network a connect left for, read once. */
export function takeConnectPlatform(): string | null {
  try {
    const value = sessionStorage.getItem(CONNECT_PLATFORM_KEY)
    sessionStorage.removeItem(CONNECT_PLATFORM_KEY)
    return value
  } catch {
    return null
  }
}
