/**
 * Which network the browser left to connect, and whether the workspace had
 * it at all before. The way back names how it went (`connect_error=`) but not
 * on which network, and one refusal reads differently on Pinterest — so the
 * landing asks here. And a network the workspace is only now taking up is
 * one no campaign publishes on yet, which the landing offers to change; a
 * reconnect, or a second account on a network already in use, is not.
 * This tab only, and only until it is read.
 */
const CONNECT_PLATFORM_KEY = 'ogen.connect.platform'

export type ConnectStart = {
  /** The network's Zernio id. */
  platform: string
  /** The workspace had no account connected on it when the connect began. */
  fresh: boolean
}

export function rememberConnectPlatform(start: ConnectStart) {
  try {
    sessionStorage.setItem(CONNECT_PLATFORM_KEY, JSON.stringify(start))
  } catch {
    // Without it the landing uses the generic wording, and asks nothing.
  }
}

/** The network a connect left for, read once. */
export function takeConnectPlatform(): ConnectStart | null {
  try {
    const value = sessionStorage.getItem(CONNECT_PLATFORM_KEY)
    sessionStorage.removeItem(CONNECT_PLATFORM_KEY)
    if (!value) return null
    const parsed: unknown = JSON.parse(value)
    if (
      typeof parsed === 'object' &&
      parsed !== null &&
      'platform' in parsed &&
      typeof parsed.platform === 'string'
    ) {
      return {
        platform: parsed.platform,
        fresh: 'fresh' in parsed && parsed.fresh === true,
      }
    }
    return null
  } catch {
    return null
  }
}
