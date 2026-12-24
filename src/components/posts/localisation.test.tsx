import { render, renderHook, screen } from '@testing-library/react'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { usePostStatusActions } from '@/hooks/usePostStatusActions'
import { i18next, loadLocaleResources } from '@/i18n'
import { describeVideoConstraints } from '@/lib/platformVideo'
import { stepLabel } from '@/lib/postQuality'
import {
  checksSummary,
  foldChecks,
  type CheckStatus,
} from '@/lib/postValidation'
import type { PostVersion } from '@/services/api/posts'
import type { Post } from '@/types/posts'
import { DeletePostDialog } from './DeletePostDialog'
import { StoryPreview } from './preview/StoryPreview'
import { PublishedUrlDialog } from './PublishedUrlDialog'
import { PostVersionsPanel } from './versions/PostVersionsPanel'

/**
 * The post editor in a language that is not English.
 *
 * In an English test a literal left in a component and a catalogue entry read
 * the same, so this renders in Spanish and asserts both that the Spanish copy
 * is there and that the English words that used to be literals are not.
 */

vi.mock('@tanstack/react-router', () => ({ useNavigate: () => vi.fn() }))
vi.mock('@/hooks/usePosts', () => ({
  useDeletePost: () => ({ mutate: vi.fn(), isPending: false }),
}))

const versions: PostVersion[] = [
  {
    id: 'v5',
    version_number: 5,
    content: 'Otro texto',
    note: 'Restored from v3',
    creator: 'user',
    created_at: '2026-12-01T10:00:00Z',
  } as PostVersion,
]
vi.mock('@/hooks/usePostVersions', () => ({
  usePostVersions: () => ({
    versions,
    loading: false,
    save: vi.fn(),
    restore: vi.fn(),
    remove: vi.fn(),
  }),
}))

const post = (over: Partial<Post> = {}) =>
  ({
    id: 'p1',
    campaign_id: 'c1',
    title: 'Hola',
    content: 'Texto',
    status: 'draft',
    scheduled_at: null,
    platform_id: '',
    platform_post_type: '',
    platform: { name: 'LinkedIn' },
    ...over,
  }) as unknown as Post

const t = i18next.t

beforeAll(async () => {
  await loadLocaleResources('es')
  await loadLocaleResources('uk')
  await i18next.changeLanguage('es')
})

afterAll(async () => {
  await i18next.changeLanguage('en')
})

describe('the post editor in Spanish', () => {
  it('says what deleting a published post does', () => {
    render(
      <DeletePostDialog
        post={post({ status: 'published' })}
        isOpen
        onClose={vi.fn()}
      />,
    )
    expect(screen.getByText('¿Eliminar «Hola»?')).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Eliminar de todos modos' }),
    ).toBeInTheDocument()
    // One sentence in the catalogue, its bold part still bold.
    expect(
      screen.getByText('lo publicado sigue visible en la red social').tagName,
    ).toBe('STRONG')
    expect(document.body).not.toHaveTextContent(/already been published|DELETE/)
  })

  it('says when a scheduled post was going out', () => {
    render(
      <DeletePostDialog
        post={post({
          status: 'scheduled',
          scheduled_at: '2026-12-05T10:00:00Z',
        })}
        isOpen
        onClose={vi.fn()}
      />,
    )
    expect(screen.getByText(/^programada para el .*2026/).tagName).toBe(
      'STRONG',
    )
    expect(document.body).not.toHaveTextContent(/scheduled|cannot be undone/)
  })

  it('asks for the published link', () => {
    render(
      <PublishedUrlDialog
        post={post({ status: 'scheduled_for_manual_publishing' })}
        isOpen
        onClose={vi.fn()}
        verifyExternal={vi.fn()}
        saveUnverified={vi.fn()}
      />,
    )
    expect(screen.getByText('¿Dónde la publicaste?')).toBeInTheDocument()
    expect(
      screen.getByText(/acabas de publicar en LinkedIn\./),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'No tengo el enlace' }),
    ).toBeInTheDocument()
    expect(document.body).not.toHaveTextContent(/Post link|Paste|LINK/)
  })

  it('names the versions, and the one a restore came from', () => {
    render(<PostVersionsPanel doc={post()} />)
    expect(screen.getByText('Versiones')).toBeInTheDocument()
    expect(screen.getByText('Versión 5')).toBeInTheDocument()
    expect(screen.getByText('Actual')).toBeInTheDocument()
    expect(
      screen.getByText(/Restaurada desde la versión 3/),
    ).toBeInTheDocument()
    expect(document.body).not.toHaveTextContent(
      /Version \d|Current|Restore|View/,
    )
  })

  it('labels the moves, and what stands in their way', () => {
    const { result } = renderHook(() =>
      usePostStatusActions({
        post: post(),
        transitionStatus: vi.fn(),
        schedule: vi.fn(),
        cancelScheduled: vi.fn(),
        requestVerification: vi.fn(),
        publishMethod: 'auto',
        context: {} as Parameters<typeof usePostStatusActions>[0]['context'],
      }),
    )
    const ready = result.current.userActions.find(
      (a) => a.next === 'ready_for_publish',
    )
    expect(ready?.label).toBe('Marcar como lista')
    expect(ready?.blockers.map((b) => b.message)).toContain(
      'Elige primero una plataforma',
    )
  })

  it('draws an empty story', () => {
    render(
      <StoryPreview
        text=""
        title=""
        media={[]}
        postType="story"
        author={{ name: null, username: null, avatarUrl: null }}
        timeLabel="ahora"
        network="instagram"
      />,
    )
    expect(screen.getByText(/^Una historia es una foto/)).toBeInTheDocument()
    expect(screen.getByText('Enviar mensaje')).toBeInTheDocument()
    expect(screen.getByText('tu.cuenta')).toBeInTheDocument()
    expect(document.body).not.toHaveTextContent(/story|Send/)
  })
})

describe('the words the libraries make', () => {
  const check = (status: CheckStatus, id: string) => ({
    id,
    label: id,
    status,
    detail: '',
  })

  it('writes the checks in Spanish', () => {
    expect(foldChecks(t, []).heading).toBe('Requisitos de la plataforma')
    expect(checksSummary(t, [check('fail', 'a'), check('warn', 'b')])).toBe(
      '1 problema por corregir, 1 por revisar',
    )
    expect(stepLabel(t, 'persist')).toBe('Guardando')
    expect(
      describeVideoConstraints(t, {
        allowedFormats: ['mp4'],
        maxFileSizeBytes: 500 * 1024 * 1024,
        maxDurationSeconds: null,
        minDurationSeconds: 3,
      } as Parameters<typeof describeVideoConstraints>[1]),
    ).toBe('MP4 · hasta 500 MB · mínimo 3 s')
  })

  it('counts the checks in each Ukrainian form', () => {
    const uk = i18next.getFixedT('uk')
    const failing = (n: number) =>
      checksSummary(
        uk,
        Array.from({ length: n }, (_, i) => check('fail', `c${i}`)),
      )
    expect(failing(1)).toBe('1 проблему треба виправити')
    expect(failing(3)).toBe('3 проблеми треба виправити')
    expect(failing(5)).toBe('5 проблем треба виправити')
  })
})
