import { act, fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { QueryWrapper } from '@/test/queryWrapper'
import {
  buildPlatformView,
  getPlatformByZernioId,
} from '@/lib/platformDictionary'
import { makePlatform } from '@/lib/platformFixtures'
import { flushPendingSave } from '@/lib/pendingSaves'
import { useAssistantStore } from '@/stores/assistantStore'
import type { Campaign } from '@/types/campaigns'
import { CampaignSettingsForm } from './CampaignSettingsForm'

/**
 * The campaign's settings page writes its Pinterest card with the record, in
 * the header's one Save (CON-591): a card that saved on its own was a second
 * whole-campaign writer racing the first.
 */

// The server answers with the campaign as saved.
const saved = ({ payload }: { payload: Partial<Campaign> }) =>
  Promise.resolve({ ...campaign, ...payload } as Campaign)
const update = vi.fn(saved)
let registered: { dirty: boolean; save: () => Promise<unknown> } | null = null

vi.mock('@/hooks/useCampaigns', () => ({
  useUpdateCampaign: () => ({ mutateAsync: update }),
  campaignKey: (id: string) => ['campaigns', id],
}))
vi.mock('@/components/settings/settingsSave', () => ({
  useRegisterSettingsSave: (
    _id: string,
    dirty: boolean,
    save: () => Promise<unknown>,
  ) => {
    registered = { dirty, save }
  },
}))
vi.mock('@/components/ui/tags-input', () => ({ TagsInput: () => null }))
vi.mock('./CampaignDangerZone', () => ({ CampaignDangerZone: () => null }))
vi.mock('./WorkspaceSettingsDoor', () => ({
  WorkspaceSettingsDoor: () => null,
}))
vi.mock('@/hooks/usePinterest', () => ({
  usePinterestBoards: () => ({ data: { boards: [] } }),
  useRefreshBoards: () => () => {},
}))

const PIN = 'Pn4vK8mWz1Bc'
vi.mock('@/hooks/usePlatforms', () => ({
  usePlatformViews: () => {
    const info = getPlatformByZernioId('pinterest')!
    return [
      buildPlatformView(
        makePlatform({
          id: PIN,
          zernio_id: 'pinterest',
          publishers: [
            {
              id: 'zernio',
              name: 'Zernio',
              state: 'ok',
              connected: true,
              supported_post_types: ['image-post'],
              accounts: [
                {
                  id: 'k1',
                  username: 'ogenkitchen',
                  display_name: 'Ogen Kitchen',
                  avatar_url: '',
                  is_active: true,
                  connected_at: '2026-12-01T00:00:00Z',
                },
              ],
            },
          ],
        }),
        info,
      ),
    ]
  },
}))

const campaign = {
  id: 'c1',
  name: 'Spring recipes',
  tag_ids: [],
  target_platforms: [
    {
      id: PIN,
      post_types: ['image-post'],
      options: { default_boards: { k1: 'spring' } },
    },
    { id: 'Ig1', post_types: ['image-post'] },
  ],
} as unknown as Campaign

function linkField() {
  return screen.getByLabelText('Campaign link') as HTMLInputElement
}

beforeEach(() => {
  update.mockReset()
  update.mockImplementation(saved)
  registered = null
  useAssistantStore.setState({ threads: {} } as never)
})

/** A save the server holds until `land` is called. */
function holdNextSave() {
  let land!: () => void
  update.mockImplementationOnce(
    (args) =>
      new Promise<Campaign>((resolve) => {
        land = () => void saved(args).then(resolve)
      }),
  )
  return () => land()
}

describe('CampaignSettingsForm', () => {
  it('saves the Pinterest card with the record, in one write', async () => {
    render(
      <QueryWrapper>
        <CampaignSettingsForm campaign={campaign} />
      </QueryWrapper>,
    )
    expect(registered?.dirty).toBe(false)

    fireEvent.change(linkField(), {
      target: { value: 'https://ogen.app/spring' },
    })
    expect(registered?.dirty).toBe(true)

    await act(() => registered!.save())
    expect(update).toHaveBeenCalledTimes(1)
    const { payload } = update.mock.calls[0][0] as {
      payload: Campaign
    }
    expect(payload.name).toBe('Spring recipes')
    expect(payload.target_platforms).toEqual([
      {
        id: PIN,
        post_types: ['image-post'],
        options: {
          default_boards: { k1: 'spring' },
          default_link: 'https://ogen.app/spring',
        },
      },
      { id: 'Ig1', post_types: ['image-post'] },
    ])
  })

  it('follows a newer campaign while nothing is unsaved, and never writes the older options back', async () => {
    const { rerender } = render(
      <QueryWrapper>
        <CampaignSettingsForm campaign={campaign} />
      </QueryWrapper>,
    )
    // The campaign moved on elsewhere: a new link and another board.
    const newer = {
      ...campaign,
      target_platforms: [
        {
          id: PIN,
          post_types: ['image-post'],
          options: {
            default_boards: { k1: 'recipes' },
            default_link: 'https://ogen.app/newer',
          },
        },
        campaign.target_platforms[1],
      ],
    } as Campaign
    rerender(
      <QueryWrapper>
        <CampaignSettingsForm campaign={newer} />
      </QueryWrapper>,
    )
    expect(linkField().value).toBe('https://ogen.app/newer')

    // Only the name changes here, so the Pinterest options go out as the
    // campaign holds them now.
    fireEvent.change(
      screen.getByPlaceholderText('e.g. Spring product launch'),
      {
        target: { value: 'Summer recipes' },
      },
    )
    await act(() => registered!.save())
    const { payload } = update.mock.calls[0][0] as { payload: Campaign }
    expect(payload.name).toBe('Summer recipes')
    expect(payload.target_platforms[0].options).toEqual({
      default_boards: { k1: 'recipes' },
      default_link: 'https://ogen.app/newer',
    })
  })

  it('makes an assistant turn wait for a save already on its way, without sending another', async () => {
    const land = holdNextSave()
    render(
      <QueryWrapper>
        <CampaignSettingsForm campaign={campaign} />
      </QueryWrapper>,
    )
    fireEvent.change(linkField(), {
      target: { value: 'https://ogen.app/spring' },
    })
    const saving = registered!.save()
    let flushed = false
    const flush = flushPendingSave('c1').then(() => (flushed = true))
    await act(async () => {})
    expect(flushed).toBe(false)
    await act(async () => {
      land()
      await saving
      await flush
    })
    expect(flushed).toBe(true)
    expect(update).toHaveBeenCalledTimes(1)
  })

  it('runs a Save pressed during a flush after it, and the flush waits for both', async () => {
    const landFirst = holdNextSave()
    render(
      <QueryWrapper>
        <CampaignSettingsForm campaign={campaign} />
      </QueryWrapper>,
    )
    fireEvent.change(linkField(), {
      target: { value: 'https://ogen.app/spring' },
    })
    // The assistant's flush starts the save of the unsaved link…
    let flushed = false
    const flush = flushPendingSave('c1').then(() => (flushed = true))
    await act(async () => {})
    expect(update).toHaveBeenCalledTimes(1)

    // …and while it is on its way the user picks a new link and presses Save.
    fireEvent.change(linkField(), {
      target: { value: 'https://ogen.app/summer' },
    })
    const landSecond = holdNextSave()
    const second = registered!.save()
    await act(async () => {})
    // One PUT at a time: the second waits for the first.
    expect(update).toHaveBeenCalledTimes(1)

    await act(async () => landFirst())
    await act(async () => {})
    expect(update).toHaveBeenCalledTimes(2)
    // Still waiting: the flush covers the save that started during it.
    expect(flushed).toBe(false)

    await act(async () => {
      landSecond()
      await second
      await flush
    })
    expect(flushed).toBe(true)
    // The second is built on the first's answer, with the newer link.
    const { payload } = update.mock.calls[1][0] as { payload: Campaign }
    expect(payload.target_platforms[0].options?.default_link).toBe(
      'https://ogen.app/summer',
    )
  })

  it('keeps an edit typed while a save is on its way as unsaved, and sends it next', async () => {
    const land = holdNextSave()
    render(
      <QueryWrapper>
        <CampaignSettingsForm campaign={campaign} />
      </QueryWrapper>,
    )
    const name = screen.getByPlaceholderText('e.g. Spring product launch')
    fireEvent.change(name, { target: { value: 'Summer recipes' } })
    const first = registered!.save()
    await act(async () => {})
    fireEvent.change(name, { target: { value: 'Autumn recipes' } })
    await act(async () => {
      land()
      await first
    })
    expect((name as HTMLInputElement).value).toBe('Autumn recipes')
    expect(registered?.dirty).toBe(true)
    await act(() => registered!.save())
    expect(update).toHaveBeenCalledTimes(2)
    const { payload } = update.mock.calls[1][0] as { payload: Campaign }
    expect(payload.name).toBe('Autumn recipes')
  })

  it('keeps the Save away while an assistant turn on the campaign runs', async () => {
    render(
      <QueryWrapper>
        <CampaignSettingsForm campaign={campaign} />
      </QueryWrapper>,
    )
    fireEvent.change(linkField(), {
      target: { value: 'https://ogen.app/spring' },
    })
    expect(registered?.dirty).toBe(true)
    act(() =>
      useAssistantStore.setState({
        threads: { 'campaign:c1': { status: 'running' } },
      } as never),
    )
    expect(registered?.dirty).toBe(false)
    await act(() => registered!.save())
    expect(update).not.toHaveBeenCalled()
  })

  it('refuses a link the server would, before anything is sent', async () => {
    render(
      <QueryWrapper>
        <CampaignSettingsForm campaign={campaign} />
      </QueryWrapper>,
    )
    fireEvent.change(linkField(), { target: { value: 'http://ogen.app' } })
    await expect(registered!.save()).rejects.toThrow()
    expect(update).not.toHaveBeenCalled()
    expect(registered?.dirty).toBe(true)
  })
})
