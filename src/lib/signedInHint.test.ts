import { afterEach, describe, expect, it, vi } from 'vitest'
import { clearSignedInHint, signedInHintDomain } from './signedInHint.ts'

describe('signedInHintDomain', () => {
  it('is the host minus its first label', () => {
    expect(signedInHintDomain('app.getogen.com')).toBe('getogen.com')
    expect(signedInHintDomain('app.dev.getogen.com')).toBe('dev.getogen.com')
  })

  it('is nothing for localhost, an IP or a bare domain', () => {
    expect(signedInHintDomain('localhost')).toBeNull()
    expect(signedInHintDomain('127.0.0.1')).toBeNull()
    expect(signedInHintDomain('::1')).toBeNull()
    expect(signedInHintDomain('getogen.com')).toBeNull()
  })
})

describe('clearSignedInHint', () => {
  afterEach(() => vi.restoreAllMocks())

  const stubCookies = (hostname: string, initial: string) => {
    vi.spyOn(window, 'location', 'get').mockReturnValue({
      ...window.location,
      hostname,
    })
    const writes: string[] = []
    vi.spyOn(document, 'cookie', 'get').mockReturnValue(initial)
    vi.spyOn(document, 'cookie', 'set').mockImplementation((v: string) => {
      writes.push(v)
    })
    return writes
  }

  it('expires the hint on the parent domain', () => {
    const writes = stubCookies('app.getogen.com', 'a=b; ogen_signed_in=1')
    clearSignedInHint()
    expect(writes).toEqual([
      'ogen_signed_in=; Domain=getogen.com; Path=/; Max-Age=0; SameSite=Lax; Secure',
    ])
  })

  it('writes nothing when there is no hint', () => {
    const writes = stubCookies('app.getogen.com', 'a=b')
    clearSignedInHint()
    expect(writes).toEqual([])
  })

  it('writes nothing on localhost', () => {
    const writes = stubCookies('localhost', 'ogen_signed_in=1')
    clearSignedInHint()
    expect(writes).toEqual([])
  })
})
