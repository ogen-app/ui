import { render, screen } from '@testing-library/react'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { i18next, loadLocaleResources } from '@/i18n'
import { planThread } from '@/lib/threadSequence'
import type { Post } from '@/types/posts'
import { PostPreviewPanel } from './PostPreviewPanel'
import { ThreadSummary } from '../sequence/ThreadSummary'

/**
 * The thread preview in a language that is not English (CON-556).
 *
 * In an English test a literal left in a component and a catalogue entry read
 * the same, so this renders in Spanish and asserts both that the Spanish copy
 * is there and that the English words that used to be literals are not.
 * Spanish being gated off does not matter: the gate is on the entry points
 * that choose a locale, never on i18next.
 */

vi.mock('@/hooks/usePlatforms', () => ({
  usePlatformCatalog: () => ({
    resolve: () => ({
      zernioId: 'twitter',
      name: 'X',
      icon: () => null,
      color: 'currentColor',
      postTypes: [{ slug: 'thread', label: 'Thread' }],
    }),
  }),
}))
vi.mock('@/hooks/usePublishingAccount', () => ({
  usePublishingAccount: () => ({
    name: null,
    username: null,
    avatarUrl: null,
    connected: false,
  }),
}))
vi.mock('@/hooks/useCharLimit', () => ({
  useCharLimit: () => ({ limit: 280, titleLimit: null, ready: true }),
}))

beforeAll(async () => {
  await loadLocaleResources('es')
  await i18next.changeLanguage('es')
})

afterAll(async () => {
  await i18next.changeLanguage('en')
})

const doc = {
  id: 'p1',
  campaign_id: 'c1',
  platform_id: 'x',
  platform_post_type: 'thread',
  title: '',
  content: 'Uno\n\n***\n\nDos',
  published_at: null,
  scheduled_at: null,
} as unknown as Post

const base = {
  chain: true,
  content: doc.content,
  attachments: [],
  imageCap: 4,
  videoCap: 1,
}

const segment = (content: string, errors = false) => ({
  content,
  char_count: [...content].length,
  start: 0,
  end: 0,
  break: 'end' as const,
  errors: errors
    ? [
        {
          platform: 'x',
          attachment_id: '',
          rule: 'max_content_chars',
          expected: '',
          actual: '',
          message: '',
          segment: 1,
        },
      ]
    : [],
})

describe('the thread preview in Spanish', () => {
  it('says the split failed, with a retry, in Spanish', () => {
    render(
      <PostPreviewPanel
        doc={doc}
        postType="thread"
        attachments={[]}
        sequence={planThread({ ...base, preview: undefined, failed: true })}
        onRetry={() => {}}
      />,
    )
    expect(
      screen.getByText(/No se pudo calcular cómo se divide esto\./),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Reintentar' })).toBeVisible()
    expect(screen.getByText('Vista previa')).toBeInTheDocument()
    expect(screen.queryByText(/Couldn't work out/)).not.toBeInTheDocument()
    expect(screen.queryByText('Retry')).not.toBeInTheDocument()
  })

  it('draws the cards, the over-limit line and the notes in Spanish', () => {
    const long = 'x'.repeat(300)
    render(
      <PostPreviewPanel
        doc={doc}
        postType="thread"
        attachments={[]}
        sequence={planThread({
          ...base,
          preview: {
            segments: [segment('Uno'), segment(long, true)],
            limit: 280,
            max_segments: 25,
            valid: false,
            errors: [],
          },
        })}
      />,
    )
    expect(screen.getByText('Demasiado larga · 300 / 280')).toBeInTheDocument()
    expect(screen.getAllByText('Tu cuenta').length).toBeGreaterThan(0)
    expect(screen.getByText('1/2')).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: 'Hilo completo' })).toBeVisible()
    expect(screen.getByRole('radio', { name: 'En el feed' })).toBeVisible()
    expect(screen.getByText(/Todo lo demás es una aproximación/)).toBeVisible()
    expect(screen.getByText(/No hay ninguna cuenta de X/)).toBeVisible()
    for (const english of [
      /Too long/,
      /Whole thread/,
      /In the feed/,
      /Your account/,
      /Everything else is an approximation/,
      /No X account is connected/,
      /Just now/,
    ]) {
      expect(screen.queryByText(english)).not.toBeInTheDocument()
    }
  })

  it('words the thread summary in Spanish', () => {
    render(
      <ThreadSummary
        plan={planThread({ ...base, preview: undefined, idle: 'empty' })}
        platform="X"
      />,
    )
    expect(
      screen.getByText(
        'Escribe el hilo y la vista previa mostrará cada publicación.',
      ),
    ).toBeInTheDocument()
  })
})
