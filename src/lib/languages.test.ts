import { describe, expect, it } from 'vitest'
import type { Language } from '@/types/languages'
import {
  defaultCampaignLanguage,
  findLanguage,
  foldText,
  languageSubName,
  matchLanguage,
  orderForPicker,
} from './languages'

const de: Language = { code: 'de', name: 'German', native_name: 'Deutsch' }
const en: Language = { code: 'en', name: 'English', native_name: 'English' }
const es: Language = { code: 'es', name: 'Spanish', native_name: 'Español' }
const cs: Language = { code: 'cs', name: 'Czech', native_name: 'Čeština' }
const sk: Language = { code: 'sk', name: 'Slovak', native_name: 'Slovenčina' }
const sl: Language = {
  code: 'sl',
  name: 'Slovenian',
  native_name: 'Slovenščina',
}
const uk: Language = {
  code: 'uk',
  name: 'Ukrainian',
  native_name: 'Українська',
}
const all = [cs, en, de, sk, sl, es, uk]

describe('foldText', () => {
  it('ignores case and accents', () => {
    expect(foldText(' Español ')).toBe('espanol')
    expect(foldText('Čeština')).toBe('cestina')
  })
})

describe('matchLanguage', () => {
  it('finds the native name without accents', () => {
    expect(matchLanguage(es, 'espanol')).toEqual({
      field: 'native',
      start: 0,
      end: 7,
    })
    expect(matchLanguage(cs, 'cest')).toEqual({
      field: 'native',
      start: 0,
      end: 4,
    })
  })
  it('finds the English name for another script', () => {
    expect(matchLanguage(uk, 'ukr')).toEqual({
      field: 'name',
      start: 0,
      end: 3,
    })
  })
  it('finds the code', () => {
    expect(matchLanguage(de, 'de')).toEqual({
      field: 'native',
      start: 0,
      end: 2,
    })
    expect(matchLanguage(uk, 'uk')).toEqual({ field: 'name', start: 0, end: 2 })
  })
  it('misses what is not there and matches everything when empty', () => {
    expect(matchLanguage(de, 'klingon')).toBeNull()
    expect(matchLanguage(de, '  ')).toBe('all')
  })
})

describe('orderForPicker', () => {
  it('puts the workspace languages first, then all by English name', () => {
    const { used, rest, matches } = orderForPicker(all, ['de', 'xx', 'en'], '')
    expect(used.map((l) => l.code)).toEqual(['de', 'en'])
    expect(rest.map((l) => l.name)).toEqual([
      'Czech',
      'English',
      'German',
      'Slovak',
      'Slovenian',
      'Spanish',
      'Ukrainian',
    ])
    expect(matches).toEqual([])
  })
  it('flattens to the matches while filtering', () => {
    const { used, rest, matches } = orderForPicker(all, ['de'], 'slov')
    expect(used).toEqual([])
    expect(rest).toEqual([])
    expect(matches.map((m) => m.lang.code)).toEqual(['sk', 'sl'])
  })
})

describe('languageSubName', () => {
  it('shows the English name only when it differs', () => {
    expect(languageSubName(de, 'en')).toBe('German')
    expect(languageSubName(en, 'en')).toBeNull()
  })
})

describe('findLanguage', () => {
  it('finds a stored code and nothing for empty or unknown', () => {
    expect(findLanguage(all, 'de')).toBe(de)
    expect(findLanguage(all, '')).toBeUndefined()
    expect(findLanguage(all, 'Englisch')).toBeUndefined()
    expect(findLanguage(undefined, 'de')).toBeUndefined()
  })
})

describe('defaultCampaignLanguage', () => {
  it('takes the workspace language, saying whether all campaigns share it', () => {
    expect(defaultCampaignLanguage(all, ['de'], 'en')).toEqual({
      code: 'de',
      source: 'workspace',
    })
    expect(defaultCampaignLanguage(all, ['de', 'en'], 'en')).toEqual({
      code: 'de',
      source: 'mixed',
    })
  })
  it('falls back to the interface language, then English', () => {
    expect(defaultCampaignLanguage(all, [], 'uk')).toEqual({
      code: 'uk',
      source: 'interface',
    })
    expect(defaultCampaignLanguage(all, [], 'ja-JP')).toEqual({
      code: 'en',
      source: 'default',
    })
  })
})
