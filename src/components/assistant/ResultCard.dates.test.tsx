import { screen } from '@testing-library/react'
import { afterAll, describe, expect, it, vi } from 'vitest'
import { i18next, loadLocaleResources } from '@/i18n'
import { renderWithProviders } from '@/test/renderWithProviders'

vi.mock('@/hooks/usePlatforms', () => ({
  usePlatformCatalog: () => ({ resolve: () => undefined }),
}))

const { ResultCard } = await import('./ResultCard')

const dates = (startDate: string, endDate: string) => (
  <ResultCard
    undo={{ states: {}, onUndo: () => {} }}
    campaignId="c1"
    details={{ dates: { startDate, endDate, postsOutsideRange: 0 } }}
  />
)

/** The days a turn set are written as a reader writes a range, not as ISO. */
describe('the dates a turn set', () => {
  afterAll(async () => {
    await i18next.changeLanguage('en')
  })

  it('reads as one range, on the days that were set', async () => {
    await renderWithProviders(dates('2026-06-01', '2026-08-31'))
    expect(screen.getByText(/Jun 1\s–\sAug 31, 2026/)).toBeTruthy()
    expect(screen.queryByText(/2026-06-01/)).toBeNull()
  })

  it('says the one day it was sent', async () => {
    await renderWithProviders(dates('2026-06-01', ''))
    expect(screen.getByText(/Jun 1, 2026/)).toBeTruthy()
  })

  it('follows the language', async () => {
    await loadLocaleResources('es')
    await i18next.changeLanguage('es')
    await renderWithProviders(dates('2026-06-01', '2026-08-31'))
    expect(screen.getByText(/1 jun\s?–\s?31 ago 2026/)).toBeTruthy()
  })
})
