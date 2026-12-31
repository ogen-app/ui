import { describe, expect, it } from 'vitest'
import { en } from '@/i18n/resources/en'
import { es } from '@/i18n/resources/es'
import { uk } from '@/i18n/resources/uk'
import { placeGlyph } from '@/components/layout/nav/placeGlyph'
import {
  campaignIdOf,
  GO_SHORTCUTS,
  goTarget,
  rowKeys,
  shortcut,
  SHORTCUTS,
} from './shortcuts'

describe('goTarget', () => {
  it('goes to the workspace’s places outside a campaign', () => {
    expect(goTarget('i', null)).toEqual({ to: '/ideas' })
    expect(goTarget('s', null)).toEqual({ to: '/workspace-settings' })
    expect(goTarget('h', null)).toEqual({ to: '/tasks' })
    expect(goTarget('y', null)).toEqual({ to: '/activity' })
  })

  it('takes Posts and Calendar to the workspace’s own outside a campaign', () => {
    expect(goTarget('p', null)).toEqual({ to: '/posts' })
    expect(goTarget('r', null)).toEqual({ to: '/calendar' })
  })

  it('goes to the campaign’s own section inside one', () => {
    expect(goTarget('a', 'c1')).toEqual({
      to: '/campaigns/$campaignId/assets',
      params: { campaignId: 'c1' },
    })
    expect(goTarget('s', 'c1')?.to).toBe('/campaigns/$campaignId/settings')
    expect(goTarget('p', 'c1')?.to).toBe('/campaigns/$campaignId/list')
    expect(goTarget('y', 'c1')?.to).toBe('/campaigns/$campaignId/activity')
  })

  it('narrows the Inbox to the campaign’s Overview', () => {
    expect(goTarget('h', 'c1')?.to).toBe('/campaigns/$campaignId/overview')
  })

  it('keeps Campaigns the workspace’s at both levels', () => {
    expect(goTarget('c', 'c1')).toEqual({ to: '/campaigns' })
  })

  it('takes Strategy to the Foundation outside a campaign', () => {
    expect(goTarget('t', null)).toEqual({ to: '/foundation' })
    expect(goTarget('t', 'c1')?.to).toBe('/campaigns/$campaignId/strategy')
  })

  it('sends an unknown letter nowhere', () => {
    expect(goTarget('f', null)).toBeNull()
    expect(goTarget('x', 'c1')).toBeNull()
  })
})

describe('campaignIdOf', () => {
  it('reads the id off any campaign route, the post editor’s included', () => {
    expect(campaignIdOf('/campaigns/c1/strategy')).toBe('c1')
    expect(campaignIdOf('/campaigns/c1/posts/p1')).toBe('c1')
  })

  it('finds none on the list or elsewhere', () => {
    expect(campaignIdOf('/campaigns')).toBeNull()
    expect(campaignIdOf('/ideas')).toBeNull()
  })
})

describe('the table', () => {
  it('gives every id one entry', () => {
    const ids = SHORTCUTS.map((s) => s.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('never lets one scope claim a key twice', () => {
    // A dialog's keys are its own, named by the id's first part (`peek.`,
    // `move.`): only an open dialog registers them, so the peek's Esc and
    // the move question's are two claims, not one key meaning two things.
    const owner = (entry: (typeof SHORTCUTS)[number]) =>
      entry.scope === 'dialog'
        ? `dialog:${entry.id.split('.')[0]}`
        : entry.scope
    const seen = new Set<string>()
    for (const entry of SHORTCUTS)
      for (const combo of entry.keys) {
        const claim = `${owner(entry)} ${combo.shift ? '⇧' : ''}${combo.key}`
        expect(seen.has(claim), claim).toBe(false)
        seen.add(claim)
      }
  })

  it('gives `g` one letter per place, none of them `g`', () => {
    const letters = GO_SHORTCUTS.map((s) => s.keys[0].key)
    expect(new Set(letters).size).toBe(letters.length)
    expect(letters).not.toContain('g')
  })

  it('binds nothing a modifier would make the browser’s', () => {
    // A combo can only say Shift; ⌘, Ctrl and Alt are refused by `shouldFire`.
    for (const entry of SHORTCUTS)
      for (const combo of entry.keys)
        expect(
          Object.keys(combo).every((k) => k === 'key' || k === 'shift'),
        ).toBe(true)
  })

  it('labels every shortcut in every language', () => {
    for (const catalogue of [en, es, uk]) {
      for (const entry of SHORTCUTS) {
        const [section, name] = entry.label.split('.') as [
          'go' | 'action',
          string,
        ]
        const labels = catalogue.shortcuts[section] as Record<string, string>
        expect(labels[name], `${entry.label}`).toBeTruthy()
      }
      for (const entry of GO_SHORTCUTS)
        if (entry.campaign !== 'workspace') {
          const name = entry.campaign.label.split('.')[1]
          expect(
            (catalogue.shortcuts.go as Record<string, string>)[name],
          ).toBeTruthy()
        }
    }
  })

  it('has a glyph for every place a `g` row draws', () => {
    for (const entry of GO_SHORTCUTS) {
      if (entry.place !== 'campaigns')
        expect(placeGlyph(entry.place).icon).toBeTruthy()
      if (entry.campaign !== 'workspace')
        expect(placeGlyph(entry.campaign.place).icon).toBeTruthy()
    }
  })
})

describe('rowKeys', () => {
  it('shows a row’s partner keys beside its own', () => {
    const keys = (id: string) => rowKeys(shortcut(id)!).map((k) => k.key)
    expect(keys('step.previous')).toEqual(['ArrowLeft', 'ArrowRight'])
    expect(keys('list.first')).toEqual(['Home', 'End'])
    expect(keys('list.next')).toEqual(['j', 'ArrowDown'])
    expect(keys('peek.previous')).toEqual(['ArrowUp', 'ArrowDown'])
  })

  it('never shows the sheet’s own `?` twice', () => {
    expect(rowKeys(shortcut('panel.sheet')!)).toEqual([{ key: '?' }])
  })
})
