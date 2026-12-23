import { useState } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryWrapper } from '@/test/queryWrapper'
import type { Tag } from '@/types/content'

const api = vi.hoisted(() => ({ listTags: vi.fn(), createTag: vi.fn() }))
vi.mock('@/services/api/tags', () => api)

const { TagsInput } = await import('./tags-input')

const tag = (id: string, name: string) => ({ id, name, color: '' }) as Tag

function Field({
  initial,
  onChange,
}: {
  initial: string[]
  onChange: (ids: string[]) => void
}) {
  const [value, setValue] = useState(initial)
  return (
    <TagsInput
      value={value}
      onChange={(ids) => {
        onChange(ids)
        setValue(ids)
      }}
    />
  )
}

async function show(initial: string[] = []) {
  const onChange = vi.fn()
  render(<Field initial={initial} onChange={onChange} />, {
    wrapper: QueryWrapper,
  })
  return { onChange, field: await screen.findByRole('textbox') }
}

beforeEach(() => {
  api.createTag.mockReset()
  api.listTags
    .mockReset()
    .mockResolvedValue([tag('t1', 'newsletter'), tag('t2', 'news')])
})

describe('Enter', () => {
  it('adds nothing when the tag typed is already on the field', async () => {
    const { onChange, field } = await show(['t2'])
    await userEvent.type(field, 'news{Enter}')
    expect(onChange).not.toHaveBeenCalled()
    expect(field).toHaveValue('')
  })

  it('still takes a longer tag the arrows reached', async () => {
    const { onChange, field } = await show(['t2'])
    await userEvent.type(field, 'news{ArrowDown}{Enter}')
    expect(onChange).toHaveBeenCalledWith(['t2', 't1'])
  })

  it('takes the tag typed in full over one that contains it', async () => {
    const { onChange, field } = await show()
    await userEvent.type(field, 'news{Enter}')
    expect(onChange).toHaveBeenCalledWith(['t2'])
  })
})

it('keeps a tag added while another was being created', async () => {
  let created = (_tag: Tag) => {}
  api.createTag.mockReturnValue(new Promise<Tag>((r) => (created = r)))
  const { onChange, field } = await show()
  await userEvent.type(field, 'launch{Enter}')
  await userEvent.clear(field)
  await userEvent.click(screen.getByRole('button', { name: 'news' }))
  await act(async () => created(tag('t3', 'launch')))
  expect(onChange).toHaveBeenLastCalledWith(['t2', 't3'])
})
