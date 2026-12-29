import { describe, expect, it } from 'vitest'
import { bodyItemKey, bodyItems, type BodyItem } from './bodyItems'

/** A row standing for `kids` when folded, in group `g`. */
type Data = { id: string; g: string; kids?: Data[] }
const row = (id: string, g = 'a', kids?: Data[]) => ({
  id,
  original: { id, g, kids },
})

const options = {
  folded: new Set<string>(),
  locale: 'en',
  rowIdOf: (d: Data) => d.id,
  subRowsOf: (d: Data) => d.kids,
  weightOf: (d: Data) => d.kids?.length ?? 1,
}
const keys = (items: BodyItem<Data>[]) => items.map(bodyItemKey)

describe('bodyItems (CON-640)', () => {
  const fold = row('fold:pc1', 'a', [
    { id: 'li', g: 'b' },
    { id: 'x', g: 'a' },
  ])

  it('draws an open row’s children under it, in their own order', () => {
    const items = bodyItems([row('p0'), fold, row('p2')], {
      ...options,
      expanded: new Set(['fold:pc1']),
    })
    expect(keys(items)).toEqual([
      'p0',
      'fold:pc1',
      'fold:pc1:li',
      'fold:pc1:x',
      'p2',
    ])
  })

  it('draws nothing under a closed row, or one no longer there', () => {
    expect(keys(bodyItems([row('p0'), fold], options))).toEqual([
      'p0',
      'fold:pc1',
    ])
    expect(
      keys(bodyItems([row('p0')], { ...options, expanded: new Set(['gone']) })),
    ).toEqual(['p0'])
  })

  it('keeps the children in the parent’s group whatever their own', () => {
    const items = bodyItems([fold, row('p1', 'b')], {
      ...options,
      groupOf: (d: Data) => ({
        key: d.g,
        label: d.g,
        rank: d.g === 'a' ? 0 : 1,
      }),
      expanded: new Set(['fold:pc1']),
    })
    expect(keys(items)).toEqual([
      'group:a',
      'fold:pc1',
      'fold:pc1:li',
      'fold:pc1:x',
      'group:b',
      'p1',
    ])
  })

  it('counts what the rows stand for under a head', () => {
    const items = bodyItems([fold, row('p1')], {
      ...options,
      groupOf: () => ({ key: 'a', label: 'a', rank: 0 }),
    })
    expect(items[0]).toMatchObject({ kind: 'group', count: 3 })
  })

  it('ends the children with the line under them, when there is one', () => {
    const items = bodyItems([fold], {
      ...options,
      expanded: new Set(['fold:pc1']),
      subRowsFootOf: () => '2 more not shown',
    })
    expect(items[items.length - 1]).toMatchObject({
      kind: 'foot',
      key: 'fold:pc1:foot',
    })
  })

  it('folds a group to its head', () => {
    const items = bodyItems([fold, row('p1')], {
      ...options,
      groupOf: () => ({ key: 'a', label: 'a', rank: 0 }),
      folded: new Set(['a']),
      expanded: new Set(['fold:pc1']),
    })
    expect(keys(items)).toEqual(['group:a'])
  })
})
