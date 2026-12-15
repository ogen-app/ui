import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useFormContext } from 'react-hook-form'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { QueryWrapper } from '@/test/queryWrapper'
import type { Campaign } from '@/types/campaigns'
import type { LanguageChangePreview } from '@/types/languages'

/**
 * The Campaign language card on Strategy (CON-613) and what Save does with a
 * new language: the confirm step, the pre-turn flush that keeps the language
 * pending, and the budget and currency the PUT keeps restating. The cards
 * around it are stubs — they are not what this is about — and the picker is a
 * plain select, which its own suite covers.
 */

let languageFlag = true
vi.mock('@/config/featureFlags', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/config/featureFlags')>()
  return {
    ...actual,
    useFeatureFlag: vi.fn((flag: string) =>
      flag === 'campaign-language' ? languageFlag : false,
    ),
  }
})

const updateCampaign = vi.fn()
vi.mock('@/hooks/useCampaigns', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/hooks/useCampaigns')>()
  return {
    ...actual,
    useCampaignTypes: () => ({ data: [], isPending: false, isFetching: false }),
    useCampaignPhases: () => ({ data: { phases: [] } }),
    useUpdateCampaign: () => ({
      mutateAsync: updateCampaign,
      mutate: vi.fn(),
    }),
  }
})

const LANGS = [
  { code: 'de', name: 'German', native_name: 'Deutsch' },
  { code: 'en', name: 'English', native_name: 'English' },
  { code: 'fr', name: 'French', native_name: 'Français' },
]
let preview: LanguageChangePreview
let previewFails = false
// Holds the preview request open until the test lets it go.
let previewGate: Promise<void> | null = null
const retryPreview = vi.fn()
vi.mock('@/hooks/useLanguages', () => ({
  LANGUAGES_KEY: ['languages'],
  useLanguages: () => ({
    data: { languages: LANGS, used_in_workspace: ['de'] },
    isPending: false,
  }),
  useLanguageChangePreview: () =>
    previewFails
      ? { data: undefined, isError: true, refetch: retryPreview }
      : { data: preview, isError: false, refetch: retryPreview },
}))
vi.mock('@/services/api/languages', () => ({
  getLanguageChangePreview: vi.fn(async () => {
    if (previewGate) await previewGate
    if (previewFails) throw new Error('down')
    return preview
  }),
}))
const toastError = vi.fn()
vi.mock('@/stores/toastStore', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/stores/toastStore')>()
  return {
    ...actual,
    toast: { ...actual.toast, error: (...a: unknown[]) => toastError(...a) },
  }
})

vi.mock('@/components/language/LanguagePicker', () => ({
  LanguagePicker: ({
    value,
    onChange,
  }: {
    value: string
    onChange: (code: string) => void
  }) => (
    <select
      aria-label="Language"
      value={value}
      onChange={(e) => onChange(e.target.value)}
    >
      {LANGS.map((l) => (
        <option key={l.code} value={l.code}>
          {l.native_name}
        </option>
      ))}
    </select>
  ),
}))

let save: () => Promise<unknown>
vi.mock('@/components/settings/settingsSave', () => ({
  useRegisterSettingsSave: (_id: string, _dirty: boolean, fn: typeof save) => {
    save = fn
  },
}))
let flush: () => Promise<void>
vi.mock('@/lib/pendingSaves.ts', () => ({
  registerPendingSave: (_key: string, fn: typeof flush) => {
    flush = fn
    return () => {}
  },
}))

// Stand-ins for the cards around the language one. Messaging edits a field,
// so a flush has something besides the language to land.
vi.mock('./MessagingCard', () => ({
  MessagingCard: () => {
    const form = useFormContext()
    return <input aria-label="Description" {...form.register('description')} />
  },
}))
vi.mock('./PostGoalCard', () => ({ PostGoalCard: () => null }))
vi.mock('./SchedulingCard', () => ({ SchedulingCard: () => null }))
vi.mock('./EndDateField', () => ({ EndDateField: () => null }))
vi.mock('./PlatformsControl', () => ({ PlatformsControl: () => null }))
vi.mock('./AccountsControl', () => ({ AccountsControl: () => null }))
vi.mock('@/components/campaigns/CampaignPhasesCard', () => ({
  CampaignPhasesCard: () => null,
}))
vi.mock('@/components/brand/CampaignBrandCard', () => ({
  CampaignBrandCard: () => null,
}))
vi.mock('@/components/series/CampaignSeriesCard', () => ({
  CampaignSeriesCard: () => null,
}))
vi.mock('@/components/campaigns/CampaignTypePicker', () => ({
  CampaignTypeCard: () => null,
  CampaignTypePicker: () => null,
}))

const { CampaignStrategyForm } = await import('./CampaignStrategyForm')
const { useReread } = await import('@/lib/campaignReread')

const campaign = {
  id: 'c1',
  name: 'Spring launch',
  description: 'About spring',
  target_persona: '',
  key_messages: '',
  tone_guidelines: '',
  campaign_type_id: 't1',
  campaign_type: null,
  type_locked: false,
  start_date: null,
  end_date: null,
  estimated_post_count: null,
  goal_cadence: 'month',
  publishing_time: '09:00',
  timezone: 'Europe/Berlin',
  publishing_days: ['mon'],
  spread_minutes: 15,
  language: 'de',
  budget: 5000,
  currency: 'EUR',
  tag_ids: [],
  target_platforms: [],
} as unknown as Campaign

function renderForm(c: Campaign = campaign) {
  const view = render(
    <QueryWrapper>
      <CampaignStrategyForm campaign={c} />
    </QueryWrapper>,
  )
  return {
    ...view,
    refresh: (next: Campaign) =>
      view.rerender(
        <QueryWrapper>
          <CampaignStrategyForm campaign={next} />
        </QueryWrapper>,
      ),
  }
}

beforeEach(() => {
  languageFlag = true
  previewFails = false
  previewGate = null
  toastError.mockReset()
  retryPreview.mockReset()
  updateCampaign.mockReset()
  updateCampaign.mockResolvedValue({ ...campaign })
  preview = {
    language: 'fr',
    assets_to_reread: 12,
    ideas_to_replace: 31,
    ideas_kept: 9,
    drafts: 14,
    scheduled_or_published: 6,
    analyses_left_this_month: 40,
  }
})

describe('Campaign language card', () => {
  it('replaces Spend & language when the flag is on', () => {
    renderForm()
    expect(screen.getByText('Campaign language')).toBeInTheDocument()
    expect(screen.queryByText('Spend & language')).not.toBeInTheDocument()
    expect(screen.queryByText('Budget')).not.toBeInTheDocument()
    expect(
      screen.getByText(/in Deutsch\. To get one piece/),
    ).toBeInTheDocument()
  })

  it('leaves the page as it was when the flag is off', () => {
    languageFlag = false
    renderForm()
    expect(screen.getByText('Spend & language')).toBeInTheDocument()
    expect(screen.getByText('Budget')).toBeInTheDocument()
    expect(screen.queryByText('Campaign language')).not.toBeInTheDocument()
  })

  it('keeps restating the stored budget and currency on Save', async () => {
    renderForm()
    await act(() => save())
    expect(updateCampaign).toHaveBeenCalledWith({
      id: 'c1',
      payload: expect.objectContaining({
        budget: 5000,
        currency: 'EUR',
        language: 'de',
      }),
    })
  })

  it('previews what a new language redoes before Save', async () => {
    renderForm()
    await userEvent.selectOptions(screen.getByLabelText('Language'), 'fr')
    expect(
      screen.getByText(/re-reads this campaign’s 12 assets in Français/),
    ).toBeInTheDocument()
    expect(
      screen.getByText(/31 ideas nobody has decided on/),
    ).toBeInTheDocument()
  })
})

describe('Saving a new language', () => {
  it('asks first; Cancel sends nothing and keeps the change pending', async () => {
    renderForm()
    await userEvent.selectOptions(screen.getByLabelText('Language'), 'fr')
    let done = false
    act(() => {
      void save().then(() => (done = true))
    })
    expect(
      await screen.findByText('Write this campaign in Français?'),
    ).toBeInTheDocument()
    expect(
      screen.getByText(/uses 12 of the 40 asset analyses/),
    ).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(done).toBe(true))
    expect(updateCampaign).not.toHaveBeenCalled()
    expect(screen.getByLabelText('Language')).toHaveValue('fr')
  })

  it('saves the language once confirmed and starts the re-read', async () => {
    renderForm()
    await userEvent.selectOptions(screen.getByLabelText('Language'), 'fr')
    act(() => {
      void save()
    })
    await userEvent.click(
      await screen.findByRole('button', { name: 'Switch to Français' }),
    )
    await waitFor(() =>
      expect(updateCampaign).toHaveBeenCalledWith({
        id: 'c1',
        payload: expect.objectContaining({ language: 'fr' }),
      }),
    )
    let reread: string | undefined
    function Probe() {
      reread = useReread('c1')?.language
      return null
    }
    render(<Probe />)
    expect(reread).toBe('fr')
  })

  it('saves without asking when there is nothing to redo', async () => {
    preview = { ...preview, assets_to_reread: 0, ideas_to_replace: 0 }
    renderForm()
    await userEvent.selectOptions(screen.getByLabelText('Language'), 'fr')
    await act(() => save())
    expect(screen.queryByText('Write this campaign in Français?')).toBeNull()
    expect(updateCampaign).toHaveBeenCalledWith({
      id: 'c1',
      payload: expect.objectContaining({ language: 'fr' }),
    })
  })
})

describe('The confirmation belongs to one language', () => {
  function gate() {
    let open!: () => void
    previewGate = new Promise<void>((resolve) => (open = resolve))
    return () => open()
  }

  it('picking another language while the preview loads saves nothing', async () => {
    const release = gate()
    renderForm()
    await userEvent.selectOptions(screen.getByLabelText('Language'), 'fr')
    let done = false
    act(() => {
      void save().then(() => (done = true))
    })
    await userEvent.selectOptions(screen.getByLabelText('Language'), 'en')
    await act(async () => release())
    await waitFor(() => expect(done).toBe(true))
    expect(screen.queryByText(/Write this campaign in/)).toBeNull()
    expect(updateCampaign).not.toHaveBeenCalled()
    expect(screen.getByLabelText('Language')).toHaveValue('en')
  })

  it('picking another language while the dialog is open cancels it', async () => {
    renderForm()
    await userEvent.selectOptions(screen.getByLabelText('Language'), 'fr')
    let done = false
    act(() => {
      void save().then(() => (done = true))
    })
    expect(
      await screen.findByText('Write this campaign in Français?'),
    ).toBeInTheDocument()
    act(() => {
      const select = screen.getByLabelText('Language', {
        selector: 'select',
      }) as HTMLSelectElement
      select.value = 'en'
      select.dispatchEvent(new Event('change', { bubbles: true }))
    })
    await waitFor(() => expect(done).toBe(true))
    expect(screen.queryByText('Write this campaign in Français?')).toBeNull()
    expect(updateCampaign).not.toHaveBeenCalled()
  })

  it('leaving the page answers an open confirmation', async () => {
    const view = renderForm()
    await userEvent.selectOptions(screen.getByLabelText('Language'), 'fr')
    let done = false
    act(() => {
      void save().then(() => (done = true))
    })
    expect(
      await screen.findByText('Write this campaign in Français?'),
    ).toBeInTheDocument()
    view.unmount()
    await waitFor(() => expect(done).toBe(true))
    expect(updateCampaign).not.toHaveBeenCalled()
  })

  it('a preview that answers after the page was left opens nothing', async () => {
    const release = gate()
    const view = renderForm()
    await userEvent.selectOptions(screen.getByLabelText('Language'), 'fr')
    let done = false
    act(() => {
      void save().then(() => (done = true))
    })
    view.unmount()
    await act(async () => release())
    await waitFor(() => expect(done).toBe(true))
    expect(updateCampaign).not.toHaveBeenCalled()
  })

  const other = { ...campaign, id: 'c2', name: 'Autumn' } as Campaign

  it('moving to another campaign answers an open confirmation', async () => {
    const view = renderForm()
    await userEvent.selectOptions(screen.getByLabelText('Language'), 'fr')
    let done = false
    act(() => {
      void save().then(() => (done = true))
    })
    expect(
      await screen.findByText('Write this campaign in Français?'),
    ).toBeInTheDocument()
    view.refresh(other)
    await waitFor(() => expect(done).toBe(true))
    expect(updateCampaign).not.toHaveBeenCalled()
  })

  it('a preview that answers after moving to another campaign saves nothing', async () => {
    preview = { ...preview, assets_to_reread: 0, ideas_to_replace: 0 }
    const release = gate()
    const view = renderForm()
    await userEvent.selectOptions(screen.getByLabelText('Language'), 'fr')
    let done = false
    act(() => {
      void save().then(() => (done = true))
    })
    view.refresh(other)
    await act(async () => release())
    await waitFor(() => expect(done).toBe(true))
    expect(updateCampaign).not.toHaveBeenCalled()
  })
})

describe('The assistant’s pre-turn flush', () => {
  it('lands other edits and holds a new language for Save', async () => {
    renderForm()
    await userEvent.selectOptions(screen.getByLabelText('Language'), 'fr')
    await userEvent.type(screen.getByLabelText('Description'), ' and summer')
    await act(() => flush())
    expect(screen.queryByText('Write this campaign in Français?')).toBeNull()
    expect(updateCampaign).toHaveBeenCalledWith({
      id: 'c1',
      payload: expect.objectContaining({
        language: 'de',
        description: 'About spring and summer',
      }),
    })
    expect(screen.getByLabelText('Language')).toHaveValue('fr')
  })

  it('sends nothing when the language is the only change', async () => {
    renderForm()
    await userEvent.selectOptions(screen.getByLabelText('Language'), 'fr')
    await act(() => flush())
    expect(updateCampaign).not.toHaveBeenCalled()
  })
})

describe('A preview that can’t be read', () => {
  it('says so on the card and offers to try again', async () => {
    previewFails = true
    renderForm()
    await userEvent.selectOptions(screen.getByLabelText('Language'), 'fr')
    expect(
      screen.getByText('Couldn’t work out what changes.'),
    ).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(retryPreview).toHaveBeenCalled()
  })

  it('is no approval: Save sends nothing and the change stays pending', async () => {
    previewFails = true
    renderForm()
    await userEvent.selectOptions(screen.getByLabelText('Language'), 'fr')
    await act(() => save())
    expect(updateCampaign).not.toHaveBeenCalled()
    expect(toastError).toHaveBeenCalledWith(
      'The language isn’t saved yet',
      expect.anything(),
    )
    expect(screen.getByLabelText('Language')).toHaveValue('fr')
  })
})

describe('A refresh while a language waits for Save', () => {
  it('takes the assistant’s edits and keeps the language pending', async () => {
    preview = { ...preview, assets_to_reread: 0, ideas_to_replace: 0 }
    const { refresh } = renderForm()
    await userEvent.selectOptions(screen.getByLabelText('Language'), 'fr')
    refresh({ ...campaign, description: 'Rewritten by the assistant' })
    await waitFor(() =>
      expect(screen.getByLabelText('Description')).toHaveValue(
        'Rewritten by the assistant',
      ),
    )
    expect(screen.getByLabelText('Language')).toHaveValue('fr')
    await act(() => save())
    expect(updateCampaign).toHaveBeenCalledWith({
      id: 'c1',
      payload: expect.objectContaining({
        language: 'fr',
        description: 'Rewritten by the assistant',
      }),
    })
  })

  it('after the pre-turn flush held the language, too', async () => {
    preview = { ...preview, assets_to_reread: 0, ideas_to_replace: 0 }
    const { refresh } = renderForm()
    await userEvent.selectOptions(screen.getByLabelText('Language'), 'fr')
    await userEvent.type(screen.getByLabelText('Description'), ' and summer')
    await act(() => flush())
    updateCampaign.mockClear()
    // The turn then rewrites the brief, and the campaign is read again.
    refresh({ ...campaign, description: 'Rewritten by the assistant' })
    await waitFor(() =>
      expect(screen.getByLabelText('Description')).toHaveValue(
        'Rewritten by the assistant',
      ),
    )
    await act(() => save())
    expect(updateCampaign).toHaveBeenCalledWith({
      id: 'c1',
      payload: expect.objectContaining({
        language: 'fr',
        description: 'Rewritten by the assistant',
      }),
    })
  })
})

describe('The pre-turn flush with the flag off', () => {
  it('lands a language typed into the old field like any other edit', async () => {
    languageFlag = false
    renderForm()
    const field = screen.getByLabelText('Language')
    await userEvent.clear(field)
    await userEvent.type(field, 'fr')
    await act(() => flush())
    expect(updateCampaign).toHaveBeenCalledWith({
      id: 'c1',
      payload: expect.objectContaining({ language: 'fr' }),
    })
  })
})
