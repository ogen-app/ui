import { afterEach, describe, expect, it } from 'vitest'
import {
  clearDraft,
  EMPTY_DRAFT,
  loadDraft,
  saveDraft,
  UPLOAD_LIFETIME_MS,
} from './feedbackStore'

afterEach(() => localStorage.clear())

const file = (id: string, uploadedAt: number) => ({
  id,
  kind: 'image' as const,
  name: `${id}.png`,
  size: 10,
  uploadedAt,
})

describe('feedback drafts', () => {
  it('survive a reload, per user', () => {
    saveDraft('u1', { ...EMPTY_DRAFT, type: 'idea', message: 'Dark mode' })
    expect(loadDraft('u1').draft).toMatchObject({
      type: 'idea',
      message: 'Dark mode',
    })
    expect(loadDraft('u2').draft).toEqual(EMPTY_DRAFT)
  })

  it('drop uploads the server has deleted, and say so', () => {
    const now = 10 * UPLOAD_LIFETIME_MS
    saveDraft('u1', {
      ...EMPTY_DRAFT,
      attachments: [
        file('old', now - UPLOAD_LIFETIME_MS - 1),
        file('fresh', now - 1_000),
      ],
    })
    const { draft, expired } = loadDraft('u1', now)
    expect(draft.attachments.map((a) => a.id)).toEqual(['fresh'])
    expect(expired).toBe(true)
  })

  it('are gone once cleared', () => {
    saveDraft('u1', { ...EMPTY_DRAFT, message: 'x' })
    clearDraft('u1')
    expect(loadDraft('u1')).toEqual({ draft: EMPTY_DRAFT, expired: false })
  })

  it('read unreadable storage as empty', () => {
    localStorage.setItem('ogen.feedbackDraft.u1', '{not json')
    expect(loadDraft('u1').draft).toEqual(EMPTY_DRAFT)
  })
})
