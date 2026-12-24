import { describe, expect, it, vi } from 'vitest'
import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryWrapper } from '@/test/queryWrapper'
import { IdeaCapture } from './IdeaCapture'

/** The field with one idea on its way, and the means to answer its save. */
async function sendOne() {
  const answers: ((saved: boolean) => void)[] = []
  const onCapture = vi.fn(
    () => new Promise<boolean>((resolve) => answers.push(resolve)),
  )
  const onClose = vi.fn()
  render(
    <>
      <p>elsewhere</p>
      <IdeaCapture onCapture={onCapture} onClose={onClose} />
    </>,
    { wrapper: QueryWrapper },
  )
  const field = screen.getByRole('textbox', { name: 'Write down an idea' })
  await userEvent.type(field, 'A brand-new idea{Enter}')
  const answer = (saved: boolean) => act(async () => answers.shift()!(saved))
  return { field, onClose, answer }
}

const pressElsewhere = () => userEvent.click(screen.getByText('elsewhere'))

/*
 * The field is cleared before the server answers, so closing at once would
 * leave a failed save nowhere to give the words back.
 */
describe('closing while an idea is on its way', () => {
  it.each([
    ['a press elsewhere', pressElsewhere],
    ['Escape', () => userEvent.keyboard('{Escape}')],
    [
      'its ×',
      () =>
        userEvent.click(
          screen.getByRole('button', { name: 'Stop adding ideas' }),
        ),
    ],
  ])('%s closes it once the idea is kept', async (_way, close) => {
    const { onClose, answer } = await sendOne()
    await close()
    expect(onClose).not.toHaveBeenCalled()
    await answer(true)
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('stays open with the words back when the save fails', async () => {
    const { field, onClose, answer } = await sendOne()
    await pressElsewhere()
    await answer(false)
    expect(onClose).not.toHaveBeenCalled()
    expect(field).toHaveValue('A brand-new idea')
  })

  it('stays open for someone who has started on the next idea', async () => {
    const { field, onClose, answer } = await sendOne()
    await pressElsewhere()
    await userEvent.type(field, 'The next')
    await answer(true)
    expect(onClose).not.toHaveBeenCalled()
    expect(field).toHaveValue('The next')
  })
})
