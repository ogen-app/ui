import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { i18next, loadLocaleResources } from '@/i18n'
import { NeedsPreview } from '@/components/campaigns/overview/CampaignOverview'
import { needsLines } from '@/components/campaigns/overview/needsLines'
import { describeResult } from '@/lib/bulkPostEdits'
import { attentionItems } from '@/lib/campaignReadiness'
import type { PlatformInfo, PlatformView } from '@/lib/platformDictionary'
import { renderWithProviders } from '@/test/renderWithProviders'
import type { Campaign, Platform } from '@/types/campaigns'
import type { Post } from '@/types/posts'
import { BulkActionDialog, type BulkAction } from './BulkActionDialog'

/**
 * The campaign's screens in Spanish, read back: the one way a literal left in
 * a component shows (`docs/conventions/i18n.md`).
 */

// The Strategy page's other cards are not what this is about; the ones with
// words of their own to check are real.
vi.mock('@/components/campaigns/CampaignPhasesCard', () => ({
  CampaignPhasesCard: () => null,
}))
vi.mock('@/components/brand/CampaignBrandCard', () => ({
  CampaignBrandCard: () => null,
}))
vi.mock('@/components/series/CampaignSeriesCard', () => ({
  CampaignSeriesCard: () => null,
}))
vi.mock('@/components/strategy/FromTheWorkspace', () => ({
  FromTheWorkspace: () => null,
}))
vi.mock('@/components/settings/settingsSave', () => ({
  useRegisterSettingsSave: () => {},
}))
vi.mock('@/hooks/useCampaigns', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/hooks/useCampaigns')>()
  return {
    ...actual,
    useCampaignTypes: () => ({ data: [], isPending: false, isFetching: false }),
    useCampaignPhases: () => ({ data: { phases: [] } }),
    useUpdateCampaign: () => ({ mutateAsync: vi.fn(), mutate: vi.fn() }),
  }
})
vi.mock('@/hooks/usePlatforms', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/hooks/usePlatforms')>()
  return { ...actual, usePlatformViews: () => views }
})
vi.mock('@/hooks/useAutoPublishAllowlist', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('@/hooks/useAutoPublishAllowlist')>()
  return { ...actual, useAutoPublishState: () => 'manual' }
})
const targets = vi.hoisted(() => ({
  list: [] as {
    platform_id: string
    account_id: string
    post_types: string[]
  }[],
}))
vi.mock('@/hooks/useCampaignAccounts', () => ({
  useCampaignAccounts: () => ({
    targets: targets.list,
    isPending: false,
    write: vi.fn(),
  }),
}))

const { CampaignStrategyForm } =
  await import('@/components/forms/campaignStrategyForm/CampaignStrategyForm')
const { AccountsControl } =
  await import('@/components/forms/campaignStrategyForm/AccountsControl')

function view(id: string, name: string): PlatformView {
  const postTypes = [
    { slug: 'text-post', label: 'Text' },
    { slug: 'image-post', label: 'Image' },
  ] as PlatformView['allowed']
  return {
    platform: { id, name } as Platform,
    info: {
      zernioId: id,
      name,
      icon: () => null,
      color: '',
    } as unknown as PlatformInfo,
    allowed: postTypes,
    available: [],
    unavailable: postTypes,
    publishers: [],
    connectedPublishers: [],
    connectedPublisherName: null,
  }
}
const views = [view('linkedin', 'LinkedIn'), view('threads', 'Threads')]

const campaign = {
  id: 'c1',
  name: 'Lanzamiento',
  description: 'De qué va',
  target_persona: '',
  key_messages: '',
  tone_guidelines: '',
  campaign_type_id: '',
  campaign_type: null,
  type_locked: false,
  start_date: '2026-06-01T00:00:00Z',
  end_date: '2026-08-31T00:00:00Z',
  estimated_post_count: 3,
  goal_cadence: 'week',
  publishing_time: '09:00',
  timezone: 'Europe/Madrid',
  publishing_days: ['mon', 'tue', 'wed', 'thu', 'fri'],
  spread_minutes: 15,
  language: 'es',
  budget: null,
  currency: 'EUR',
  tag_ids: [],
  asset_ids: [],
  target_platforms: [
    { id: 'linkedin', post_types: ['text-post'] },
    { id: 'threads', post_types: [] },
  ],
} as unknown as Campaign

const post = (id: string, status: Post['status'], extra: Partial<Post> = {}) =>
  ({
    id,
    status,
    platform_id: 'linkedin',
    platform_post_type: 'text-post',
    phase_id: null,
    scheduled_at: null,
    published_at: null,
    updated_at: '2026-07-14T00:00:00Z',
    ...extra,
  }) as Post

/** Everything on screen, the names nobody sees included. */
function allText(): string {
  const names = [
    ...document.querySelectorAll('[aria-label],[title],[placeholder]'),
  ].flatMap((el) =>
    ['aria-label', 'title', 'placeholder'].map((a) => el.getAttribute(a) ?? ''),
  )
  return [document.body.textContent, ...names].join('\n')
}

beforeAll(async () => {
  await loadLocaleResources('es')
  await i18next.changeLanguage('es')
})
afterAll(async () => {
  await i18next.changeLanguage('en')
})

describe('the bulk dialog in Spanish', () => {
  const posts = [
    post('p1', 'draft', { scheduled_at: '2026-07-20T09:00:00Z' }),
    post('p2', 'published'),
    post('p3', 'scheduled', { scheduled_at: '2026-07-20T09:00:00Z' }),
  ]
  const show = (action: BulkAction) =>
    render(
      <BulkActionDialog
        action={action}
        posts={posts}
        onClose={() => {}}
        onApply={() => {}}
        onDelete={() => {}}
        onUnlink={() => {}}
      />,
    )

  it.each<[BulkAction, string[]]>([
    ['date', ['Cambiar la fecha de publicación', 'Nueva fecha']],
    ['time', ['Cambiar la hora de publicación', 'Cada publicación conserva']],
    [
      'unschedule',
      [
        'Desprogramar publicaciones',
        'Se desprogramará 1 publicación.',
        'Se quedan como están: 1 ya publicada y 1 ya programada.',
      ],
    ],
    ['delete', ['Eliminar publicaciones', 'Se eliminará 1 publicación.']],
  ])('words %s from the catalogue', (action, expected) => {
    show(action)
    const text = allText()
    for (const words of expected) expect(text).toContain(words)
    expect(text).not.toMatch(
      /\b(post|posts|publication|Pick a date|Left alone|cancelled|Cancel|DELETE|CHANGE)\b/,
    )
  })

  it('reports the result in Spanish', () => {
    expect(
      describeResult(i18next.t, 2, [{ count: 1, reason: 'undated' }]),
    ).toBe('2 publicaciones actualizadas · 1 todavía sin fecha')
  })
})

describe("the campaign Overview's rows in Spanish", () => {
  it('words each finding and its action from the catalogue', () => {
    const items = attentionItems(
      i18next.t,
      campaign,
      [
        post('p1', 'failed'),
        post('p2', 'scheduled', { scheduled_at: '2026-10-01T09:00:00Z' }),
        post('p3', 'draft'),
      ],
      views,
      new Date('2026-07-15T12:00:00Z'),
    )
    const lines = needsLines(
      i18next.t,
      items.map((item) => ({
        ...item,
        mark: 'todo' as const,
        ignorable: null,
      })) as never,
    )
    render(<NeedsPreview title="Avisos" lines={lines} limit={lines.length} />)
    const text = [allText(), ...items.map((i) => i.actionLabel)].join('\n')
    expect(text).toContain('No se pudo publicar 1 publicación')
    expect(text).toContain('Al brief le falta: mensajes clave')
    expect(text).toContain(
      '1 publicación está programada fuera de las fechas de la campaña',
    )
    expect(text).toContain('Revisar publicaciones')
    expect(text).not.toMatch(
      /\b(post|posts|failed|scheduled|missing|campaign|account|Review|Connect|Choose)\b/,
    )
  })
})

describe('the Strategy form in Spanish', () => {
  it('words its cards from the catalogue', async () => {
    await renderWithProviders(<CampaignStrategyForm campaign={campaign} />)
    const text = allText()
    for (const words of [
      'Mensajes clave',
      '¿De qué trata esta campaña',
      'Objetivos',
      'Programación',
      'Se omiten: sábado y domingo.',
      '± 15 minutos',
      'Plataformas y tipos de publicación',
      '2 plataformas añadidas con 1 tipo de publicación.',
      'Solo publicación manual',
      'Sin conectar al espacio de trabajo.',
      'Conectar LinkedIn',
      'Sin tipo',
    ])
      expect(text).toContain(words)
    expect(text).not.toMatch(
      /\b(Messaging|Description|Goals|Posts|Counted|Every|Scheduling|Publishing|Spread|Skipping|minutes|platforms?|post types?|Not connected|Connect|Accounts|No type set|Manual publishing)\b/,
    )
  })
})

describe('the accounts list in Spanish', () => {
  const show = () =>
    renderWithProviders(
      <AccountsControl
        campaignId="c1"
        targetPlatforms={[]}
        onCommitPlatforms={() => {}}
      />,
    )
  const ENGLISH =
    /\b(accounts?|active|post types?|placeholder|Activate|DEACTIVATE|Deactivate|Removes|Connect|publish)\b/

  it('words a campaign with nowhere to publish', async () => {
    targets.list = []
    await show()
    const text = allText()
    expect(text).toContain('Ninguna cuenta activa')
    expect(text).toContain('Activar LinkedIn para esta campaña')
    expect(text).not.toMatch(ENGLISH)
  })

  it('words an open row', async () => {
    targets.list = [{ platform_id: 'linkedin', account_id: '', post_types: [] }]
    await show()
    const row = screen.getByRole('button', {
      name: 'LinkedIn: tipos de publicación',
    })
    await userEvent.click(row)
    const text = allText()
    expect(text).toContain('1 cuenta activa con 0 tipos de publicación.')
    expect(text).toContain('esta plataforma no publicará nada')
    expect(text).toContain('Desactivar plataforma')
    expect(text).not.toMatch(ENGLISH)
  })
})
