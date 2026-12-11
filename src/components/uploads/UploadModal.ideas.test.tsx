import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '@/test/renderWithProviders'
import { useUploadStore } from '@/stores/uploadStore'

/**
 * The upload's "Generate ideas" switch (CON-608): one answer for the batch,
 * on unless turned off, sent with the upload only when it is off, and absent
 * for a batch of images, which are never analysed.
 */

vi.mock('@/config/featureFlags', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/config/featureFlags')>()
  return { ...actual, useFeatureFlag: vi.fn(() => true) }
})

const { useFeatureFlag } = await import('@/config/featureFlags')
const { UploadModal } = await import('./UploadModal')

const enqueue = vi.fn()

beforeEach(() => {
  enqueue.mockReset()
  useUploadStore.setState({ enqueue })
  // The duplicate check asks the bank by checksum; nothing is there.
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          assets: [],
          next_cursor: null,
          total: 0,
          total_unfiltered: 0,
          facets: {},
        }),
        { headers: { 'Content-Type': 'application/json' } },
      ),
    ),
  )
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.mocked(useFeatureFlag).mockReturnValue(true)
})

async function stage(...files: File[]) {
  await renderWithProviders(
    <UploadModal isOpen onClose={() => {}} campaignId="camp-1" />,
  )
  const input = document.querySelector('input[type="file"]')
  await userEvent.upload(input as HTMLInputElement, files, {
    applyAccept: false,
  })
}

const pdf = () => new File(['%PDF-1.7'], 'brand-guidelines.pdf')
const png = () => new File(['picture'], 'logo.png', { type: 'image/png' })

describe('the Generate ideas switch', () => {
  it('is on, and an upload left that way asks for ideas', async () => {
    await stage(pdf())

    const toggle = screen.getByRole('switch', { name: 'Generate ideas' })
    expect(toggle).toHaveAttribute('aria-checked', 'true')
    expect(
      screen.getByText('Ogen reads each file and suggests post ideas from it.'),
    ).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Upload (1)' }))
    expect(enqueue).toHaveBeenCalledWith([expect.any(File)], {
      campaignId: 'camp-1',
      postId: null,
    })
  })

  it('turned off, says so and uploads the batch with its ideas off', async () => {
    await stage(pdf(), png())

    await userEvent.click(
      screen.getByRole('switch', { name: 'Generate ideas' }),
    )
    expect(
      screen.getByText(/These files go in as sources only, with no ideas/),
    ).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Upload (2)' }))
    expect(enqueue).toHaveBeenCalledWith([expect.any(File), expect.any(File)], {
      campaignId: 'camp-1',
      postId: null,
      ideasOff: true,
    })
  })

  it('is not offered for a batch of images alone', async () => {
    await stage(png())

    await screen.findByText('logo.png')
    expect(screen.queryByRole('switch')).not.toBeInTheDocument()
  })

  it('is not offered while the feature is not built', async () => {
    vi.mocked(useFeatureFlag).mockReturnValue(false)
    await stage(pdf())

    await screen.findByText('brand-guidelines.pdf')
    expect(screen.queryByRole('switch')).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Upload (1)' }))
    expect(enqueue).toHaveBeenCalledWith([expect.any(File)], {
      campaignId: 'camp-1',
      postId: null,
    })
  })
})
