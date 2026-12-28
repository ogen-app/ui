import type { HelpRelease } from '@/types/help'
import { p } from './pt'

/**
 * Releases for the tests (CON-652), in the shape `services/help/sanity.ts`
 * projects out of a `release` document. Ogen 8 as it was published, cut
 * down to two highlights; the second links a test article so "Open help"
 * has somewhere to go.
 */
export const HELP_RELEASES: Record<number, HelpRelease> = {
  8: {
    number: 8,
    date: '2026-12-21',
    title: 'Telegram, Pinterest and a language for every campaign',
    summary:
      'Publish to Telegram channels and groups and to Pinterest boards, choose the language each campaign is written in, and send feedback from any screen.',
    language: 'en',
    cover: null,
    highlights: [
      {
        _key: 'highlight-1',
        title: 'Publish to Telegram channels and groups',
        availability: 'rolling-out',
        body: [p('Connect a Telegram channel or group and post to it.')],
        media: null,
        articles: [],
      },
      {
        _key: 'highlight-2',
        title: 'Pin to Pinterest',
        availability: 'everyone',
        body: [p('Pick a board for each pin.')],
        media: {
          alt: 'A pin with its board chosen',
          image: {
            url: 'https://cdn.sanity.io/images/s5ikqvpd/production/pin.png',
            width: 1600,
            height: 900,
          },
          video: null,
        },
        articles: ['page-posts'],
      },
    ],
  },
}
