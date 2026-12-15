import { describe, expect, it } from 'vitest'
import { nativeLanguageName } from './nativeLanguageName'

const LANGS = [
  { code: 'de', name: 'German', native_name: 'Deutsch' },
  { code: 'en', name: 'English', native_name: 'English' },
]

describe('nativeLanguageName', () => {
  it('names a catalog language in its own words', () => {
    expect(nativeLanguageName(LANGS, 'de')).toBe('Deutsch')
  })

  it('keeps a stored code the catalog doesn’t know', () => {
    expect(nativeLanguageName(LANGS, 'Englisch')).toBe('Englisch')
  })

  it('reads an empty language as the default', () => {
    expect(nativeLanguageName(LANGS, '')).toBe('English')
    expect(nativeLanguageName(undefined, '')).toBe('English')
  })
})
