import { screen } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import { i18next, loadLocaleResources } from '@/i18n'
import { useUploadStore, type UploadItem } from '@/stores/uploadStore'
import { renderWithProviders } from '@/test/renderWithProviders'
import { UploadTracker } from './UploadTracker'

const item = (id: string, over: Partial<UploadItem>): UploadItem => ({
  id,
  campaignId: null,
  postId: null,
  file: new File(['x'], `${id}.md`),
  filename: `${id}.md`,
  sizeBytes: 1,
  kind: 'md',
  phase: 'uploading',
  progress: 40,
  ...over,
})

afterEach(async () => {
  useUploadStore.setState({ items: [] })
  await i18next.changeLanguage('en')
})

it('reads the tray in the language on screen', async () => {
  await loadLocaleResources('es')
  await i18next.changeLanguage('es')
  useUploadStore.setState({
    items: [item('a', {}), item('b', { phase: 'failed', error: undefined })],
  })
  await renderWithProviders(<UploadTracker />)

  expect(screen.getByText('Subiendo 1…')).toBeInTheDocument()
  expect(screen.getByText(/^Subiendo: 40/)).toBeInTheDocument()
  expect(screen.getByText('Fallido')).toBeInTheDocument()
  expect(
    screen.getByRole('button', { name: 'Reintentar la subida' }),
  ).toBeInTheDocument()
  expect(document.body.textContent).not.toMatch(/Uploading|Failed|Clear/)
})
