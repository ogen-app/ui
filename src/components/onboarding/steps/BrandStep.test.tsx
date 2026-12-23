import { beforeEach, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { renderWithProviders } from '@/test/renderWithProviders'
import { getBrand } from '@/services/api/brand'
import type { BrandData } from '@/components/brand/types'
import type { DistillRun } from '@/types/brandDistill'
import { BrandStep } from './BrandStep'

vi.mock('@/services/api/brand', async (actual) => ({
  ...(await actual<typeof import('@/services/api/brand')>()),
  getBrand: vi.fn(),
}))

const RUN = {
  id: 'r1',
  status: 'ready',
  coverage: {},
  reads: [],
  website: null,
  sources: [],
  answers: [],
  proposal: {
    voices: [
      {
        proposalId: 'v1',
        name: 'House voice',
        whenToUse: '',
        isDefault: true,
        thin: false,
        samples: [],
        rules: {},
        channelNotes: {},
        evidence: [],
      },
    ],
    audiences: [],
    guardrails: {
      mayClaim: [],
      neverClaim: [],
      bannedWords: [],
      disclaimer: null,
    },
    facts: [],
    positioning: { statement: null, differentiators: [] },
    questions: [],
    coverage: {},
    dropped: { ungrounded: 0, duplicate: 0, limit: 0 },
  },
} as unknown as DistillRun

const noop = () => {}

const show = () =>
  renderWithProviders(
    <BrandStep
      run={RUN}
      name="Acme"
      nameFrom={null}
      onName={noop}
      onBack={noop}
      onSave={noop}
    />,
  )

beforeEach(() => {
  vi.mocked(getBrand).mockReset()
})

it('says which voice becomes the default of a workspace with none', async () => {
  vi.mocked(getBrand).mockResolvedValue({ voices: [] } as unknown as BrandData)
  await show()
  expect(await screen.findByText('becomes your default')).toBeInTheDocument()
  expect(screen.getByText('1 proposed · you have none')).toBeInTheDocument()
})

it('promises nothing until the brand is read', async () => {
  vi.mocked(getBrand).mockReturnValue(new Promise(() => {}))
  await show()
  expect(screen.getByText('1 proposed')).toBeInTheDocument()
  expect(screen.queryByText('becomes your default')).toBeNull()
})
