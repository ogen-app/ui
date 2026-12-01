import { beforeAll, describe, expect, it } from 'vitest'

import { i18next, loadLocaleResources } from '@/i18n'

/**
 * Ukrainian has four plural forms where the English catalogue has two, so
 * these check that i18next reaches all four — and that none of them falls
 * back to English, which is what a missing `_few` or `_many` would do.
 */
describe('Ukrainian', () => {
  beforeAll(() => loadLocaleResources('uk'))

  const t = (count: number) =>
    i18next.getFixedT('uk')('nav.activityUnread', { count })

  it.each([
    [1, '1 непрочитаний запис'],
    [21, '21 непрочитаний запис'],
    [3, '3 непрочитані записи'],
    [24, '24 непрочитані записи'],
    [5, '5 непрочитаних записів'],
    [11, '11 непрочитаних записів'],
    [0, '0 непрочитаних записів'],
    [1.5, '1.5 непрочитаного запису'],
  ])('writes %d in its own form', (count, text) => {
    expect(t(count)).toBe(text)
  })

  it('is a separate catalogue from the English one', () => {
    expect(i18next.getFixedT('uk')('nav.campaigns')).toBe('Кампанії')
  })
})
