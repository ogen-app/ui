import { describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, waitFor } from '@testing-library/react'
import { seamNeedle } from '@/lib/threadSeams'
import { PostContentEditor } from './PostContentEditor'
import type {
  ThreadLineInput,
  ThreadLinePost,
  ThreadLineWords,
} from './editor/threadLinePlugin'

/**
 * The thread line in the mounted editor (CON-584): the plugin rides
 * BlockNote's own extension list, numbers each post down a line, and every
 * control under a post saves an edit of the one body — dividers added,
 * removed or moved, never a word changed.
 */

vi.mock('@/services/api/images', () => ({ uploadImage: vi.fn() }))

const words: ThreadLineWords = {
  count: (length, limit) => `${length} / ${limit}`,
  aria: (n, total) => `Post ${n} of ${total}`,
  shownInFeed: 'Shown in the feed',
  addMedia: 'Add media',
  moveUp: 'Move up',
  moveDown: 'Move down',
  merge: (n) => `Merge with post ${n}`,
  addHere: 'Add a post here',
  addEnd: 'Add a post at the end',
  autoBreak: 'Ogen breaks here for length',
  keepBreak: 'Keep this break',
  over: (by) => `${by} over the limit.`,
  splitAfter: (w) => `Split after “…${w}”`,
  empty: 'Empty posts are left out when it publishes.',
  write: (n) => `Write post ${n}`,
  file: (name, n) => `${name}, on post ${n}`,
  image: 'Image',
}

function post(
  text: string,
  kind: ThreadLinePost['kind'],
  over: Partial<ThreadLinePost> = {},
): ThreadLinePost {
  return {
    kind,
    needle: seamNeedle(text),
    count: text.length,
    warn: false,
    overBy: 0,
    media: [],
    thumbs: [],
    ...over,
  }
}

function line(
  posts: ThreadLinePost[],
  { locked = false, limit = 280 }: { locked?: boolean; limit?: number } = {},
): ThreadLineInput {
  return { posts, limit, stale: false, locked, words }
}

/** Three posts: two the author broke, the third cut from the second for length. */
const BODY =
  'One post here.\n\n***\n\nTwo starts. Three starts here after a cut.'
const THREE = () =>
  line([
    post('One post here.', 'start'),
    post('Two starts.', 'divider', { warn: true }),
    post('Three starts here after a cut.', 'auto', {
      tailBefore: 'Two starts.',
    }),
  ])

/** Three posts, every one broken by the author. */
const BROKEN = 'One.\n\n***\n\nTwo.\n\n***\n\nThree.'
const BROKEN_LINE = () =>
  line([
    post('One.', 'start'),
    post('Two.', 'divider'),
    post('Three.', 'divider'),
  ])

/** Renders, waits for the line, and returns what saving would send. */
async function mount(
  content: string,
  thread: ThreadLineInput | null,
  props: Partial<Parameters<typeof PostContentEditor>[0]> = {},
) {
  const onContentChange = vi.fn()
  const utils = render(
    <PostContentEditor
      content={content}
      onContentChange={onContentChange}
      thread={thread}
      {...props}
    />,
  )
  if (thread) {
    await waitFor(() =>
      expect(
        utils.container.querySelectorAll('.thread-num').length,
      ).toBeGreaterThan(0),
    )
  }
  return { ...utils, onContentChange }
}

/** Presses a control and lets the autosave run. */
async function press(button: HTMLElement) {
  vi.useFakeTimers({ shouldAdvanceTime: true })
  fireEvent.click(button)
  await act(async () => {
    vi.advanceTimersByTime(600)
  })
  vi.useRealTimers()
}

describe('PostContentEditor on a thread', () => {
  it('numbers each post down a thread line', async () => {
    const { container, getAllByText } = await mount(BODY, THREE())
    const numbers = [...container.querySelectorAll('.thread-num')]
    expect(numbers.map((n) => n.getAttribute('aria-label'))).toEqual([
      'Post 1 of 3',
      'Post 2 of 3',
      'Post 3 of 3',
    ])
    expect(numbers.map((n) => n.textContent)).toEqual(['1', '2', '3'])
    expect(numbers[1]).toHaveClass('thread-num--warn')
    // The author's divider gives way to the line; it is not drawn as a rule.
    expect(container.querySelectorAll('.thread-break')).toHaveLength(1)
    expect(getAllByText('Shown in the feed')).toHaveLength(1)
    // The server's length cut is offered, not drawn as a post boundary.
    expect(getAllByText('Ogen breaks here for length')).toHaveLength(1)
  })

  it('keeps a length break as a divider of the author’s own', async () => {
    const { findByRole, onContentChange } = await mount(BODY, THREE())
    await press(await findByRole('button', { name: 'Keep this break' }))
    expect(onContentChange).toHaveBeenLastCalledWith(
      'One post here.\n\n***\n\nTwo starts.\n\n***\n\nThree starts here after a cut.\n',
    )
  })

  it('adds an empty post at the end, numbered and waiting for its words', async () => {
    const { container, findByRole } = await mount(BROKEN, BROKEN_LINE())
    fireEvent.click(
      await findByRole('button', { name: 'Add a post at the end' }),
    )
    await waitFor(() =>
      expect(container.querySelectorAll('.thread-num')).toHaveLength(4),
    )
    expect(
      container.querySelector('[data-thread-placeholder]'),
    ).toHaveAttribute('data-thread-placeholder', 'Write post 4')
  })

  it('moves a post down, the dividers staying put', async () => {
    const { findAllByRole, onContentChange } = await mount(
      BROKEN,
      BROKEN_LINE(),
    )
    const [first] = await findAllByRole('button', { name: 'Move down' })
    await press(first)
    expect(onContentChange).toHaveBeenLastCalledWith(
      'Two.\n\n***\n\nOne.\n\n***\n\nThree.\n',
    )
  })

  it('merges a post into the one above', async () => {
    const { findByRole, onContentChange } = await mount(BROKEN, BROKEN_LINE())
    await press(await findByRole('button', { name: 'Merge with post 1' }))
    expect(onContentChange).toHaveBeenLastCalledWith(
      'One.\n\nTwo.\n\n***\n\nThree.\n',
    )
  })

  it('splits a post over the limit after its last full sentence that fits', async () => {
    const text = 'First sentence here. Second sentence here.'
    const { findByRole, onContentChange } = await mount(
      `${text}\n\n***\n\nAnother.`,
      line(
        [
          post(text, 'start', { warn: true, overBy: 17 }),
          post('Another.', 'divider'),
        ],
        { limit: 25 },
      ),
    )
    await press(
      await findByRole('button', {
        name: 'Split after “…First sentence here.”',
      }),
    )
    expect(onContentChange).toHaveBeenLastCalledWith(
      'First sentence here.\n\n***\n\nSecond sentence here.\n\n***\n\nAnother.\n',
    )
  })

  it('adds media to a post through a file picker, onto that post', async () => {
    const onDropOnPost = vi.fn()
    const { container, findAllByRole } = await mount(BROKEN, BROKEN_LINE(), {
      onDropOnPost,
    })
    const second = (await findAllByRole('button', { name: 'Add media' }))[1]
    fireEvent.click(second)
    const input = container.querySelector('input[type="file"]')!
    const file = new File(['x'], 'a.png', { type: 'image/png' })
    fireEvent.change(input, { target: { files: [file] } })
    expect(onDropOnPost).toHaveBeenCalledWith([file], 1)
  })

  it('adds media to the post it was asked on, when another opens alike', async () => {
    const onDropOnPost = vi.fn()
    const { container, findAllByRole } = await mount(
      'Same words.\n\n***\n\nSame words.',
      line([post('Same words.', 'start'), post('Same words.', 'divider')]),
      { onDropOnPost },
    )
    const second = (await findAllByRole('button', { name: 'Add media' }))[1]
    fireEvent.click(second)
    const input = container.querySelector('input[type="file"]')!
    const file = new File(['x'], 'a.png', { type: 'image/png' })
    fireEvent.change(input, { target: { files: [file] } })
    expect(onDropOnPost).toHaveBeenCalledWith([file], 1)
  })

  it('moves a picture onto another post when it is dragged there', async () => {
    const onMoveToPost = vi.fn()
    const thumb = {
      id: 'att-1',
      src: 'https://cdn/a.png',
      alt: 'A cat',
      label: '',
    }
    const { container } = await mount(
      BROKEN,
      line([
        post('One.', 'start', { thumbs: [thumb] }),
        post('Two.', 'divider'),
        post('Three.', 'divider'),
      ]),
      { onMoveToPost },
    )
    const img = container.querySelector<HTMLImageElement>('.thread-thumb')!
    expect(img.draggable).toBe(true)

    // A stand-in for the browser's DataTransfer, which jsdom lacks.
    const store = new Map<string, string>()
    const dataTransfer = {
      setData: (type: string, value: string) => store.set(type, value),
      getData: (type: string) => store.get(type) ?? '',
      get types() {
        return [...store.keys()]
      },
      effectAllowed: 'all',
      dropEffect: 'none',
    }
    // BlockNote's own drag handling asks where the pointer is, which jsdom
    // cannot say.
    document.elementFromPoint ??= () => null
    fireEvent.dragStart(img, { dataTransfer })
    // Dropped under the third post: that post's foot, not the next post's.
    const feet = container.querySelectorAll('[data-thread-post]')
    const third = feet[feet.length - 1]
    fireEvent.dragOver(third, { dataTransfer })
    fireEvent.drop(third, { dataTransfer })
    expect(onMoveToPost).toHaveBeenCalledWith('att-1', 2)
  })

  it('moves a file to the next or previous post from the keyboard', async () => {
    const onMoveToPost = vi.fn()
    const { getByRole } = await mount(
      BROKEN,
      line([
        post('One.', 'start'),
        post('Two.', 'divider', {
          thumbs: [
            { id: 'att-1', src: 'https://cdn/a.png', alt: 'A cat', label: '' },
          ],
        }),
        post('Three.', 'divider'),
      ]),
      { onMoveToPost },
    )
    const tile = getByRole('img', { name: 'A cat, on post 2' })
    expect(tile.tabIndex).toBe(0)
    fireEvent.keyDown(tile, { key: 'ArrowDown', altKey: true })
    expect(onMoveToPost).toHaveBeenLastCalledWith('att-1', 2)
    fireEvent.keyDown(tile, { key: 'ArrowUp', altKey: true })
    expect(onMoveToPost).toHaveBeenLastCalledWith('att-1', 0)
    // Without Alt the arrows are the page's, not a move.
    fireEvent.keyDown(tile, { key: 'ArrowDown' })
    expect(onMoveToPost).toHaveBeenCalledTimes(2)
  })

  describe('focus after a keyboard move', () => {
    const cat = {
      id: 'att-1',
      src: 'https://cdn/a.png',
      alt: 'A cat',
      label: '',
    }
    const on = (n: number) =>
      line(
        ['One.', 'Two.', 'Three.'].map((text, i) =>
          post(text, i === 0 ? 'start' : 'divider', {
            thumbs: i === n ? [cat] : [],
          }),
        ),
      )

    /** Moves the cat from post 2 down, and lands it once the save is in. */
    async function moveDown(between: (editor: HTMLElement) => void = () => {}) {
      const onMoveToPost = vi.fn()
      const onContentChange = vi.fn()
      const props = { content: BROKEN, onContentChange, onMoveToPost }
      const utils = render(<PostContentEditor {...props} thread={on(1)} />)
      const tile = await waitFor(() =>
        utils.getByRole('img', { name: 'A cat, on post 2' }),
      )
      tile.focus()
      fireEvent.keyDown(tile, { key: 'ArrowDown', altKey: true })
      expect(onMoveToPost).toHaveBeenCalledWith('att-1', 2)

      // A new split while the move is still saving: the file is drawn on
      // its old post again, and the request waits.
      utils.rerender(
        <PostContentEditor {...props} thread={{ ...on(1), stale: true }} />,
      )
      between(utils.container.querySelector<HTMLElement>('.ProseMirror')!)

      utils.rerender(<PostContentEditor {...props} thread={on(2)} />)
      await act(async () => {})
      return utils.getByRole('img', { name: 'A cat, on post 3' })
    }

    it('follows the file to the post it was sent to', async () => {
      const landed = await moveDown()
      expect(document.activeElement).toBe(landed)
    })

    it('never takes it back from a click made while the move was saving', async () => {
      let editor: HTMLElement | null = null
      const landed = await moveDown((dom) => {
        editor = dom
        dom.focus()
      })
      expect(document.activeElement).not.toBe(landed)
      expect(document.activeElement).toBe(editor)
    })
  })

  it('draws a file with no picture as a tile that can still be dragged', async () => {
    const { container } = await mount(
      BROKEN,
      line([
        post('One.', 'start', {
          thumbs: [{ id: 'vid-1', src: null, alt: '', label: 'Video' }],
        }),
        post('Two.', 'divider'),
        post('Three.', 'divider'),
      ]),
    )
    const tile = container.querySelector<HTMLElement>('.thread-thumb--file')!
    expect(tile.textContent).toBe('Video')
    expect(tile.draggable).toBe(true)
  })

  it('leaves the pictures of a locked post where they are', async () => {
    const { container } = await mount(
      BROKEN,
      line(
        [
          post('One.', 'start', {
            thumbs: [
              { id: 'att-1', src: 'https://cdn/a.png', alt: '', label: '' },
            ],
          }),
          post('Two.', 'divider'),
          post('Three.', 'divider'),
        ],
        { locked: true },
      ),
      { readOnly: true },
    )
    expect(
      container.querySelector<HTMLImageElement>('.thread-thumb')!.draggable,
    ).toBe(false)
  })

  it('offers nothing to press on a locked post', async () => {
    const { container, queryByRole } = await mount(
      BODY,
      { ...THREE(), locked: true },
      { readOnly: true },
    )
    expect(container.querySelectorAll('.thread-num')).toHaveLength(3)
    for (const name of [
      'Keep this break',
      'Add a post at the end',
      'Add media',
    ]) {
      expect(queryByRole('button', { name })).toBeNull()
    }
  })

  it('offers nothing to press while the assistant is rewriting the post', async () => {
    const { queryByRole } = await mount(BODY, THREE(), { busy: true })
    expect(queryByRole('button', { name: 'Keep this break' })).toBeNull()
    expect(queryByRole('button', { name: 'Add a post at the end' })).toBeNull()
  })

  it('finds a post past its divider when post 1 says the same words', async () => {
    const { container } = await mount(
      'Intro. Next step.\n\n***\n\nNext step.',
      line([
        { ...post('Intro. Next step.', 'start'), needle: 'Intro.' },
        { ...post('Next step.', 'divider'), needle: 'Next step.' },
      ]),
    )
    const second = container.querySelectorAll('.thread-num')[1]
    // The second number opens the paragraph after the divider, not post 1.
    expect(second.closest('[data-content-type]')?.textContent).toBe(
      '2Next step.',
    )
  })

  it('draws nothing on a post that is not a thread', async () => {
    const { container, findByText } = await mount(BODY, null)
    await findByText(/One post here/)
    expect(container.querySelector('.thread-num')).toBeNull()
  })
})

describe('the keystrokes the editor is still holding', () => {
  /** An editor with an edit made and not yet reported. */
  async function edited(props: Partial<Parameters<typeof mount>[2]> = {}) {
    const editor = await mount(BODY, THREE(), props)
    fireEvent.click(
      await editor.findByRole('button', { name: 'Keep this break' }),
    )
    expect(editor.onContentChange).not.toHaveBeenCalled()
    return editor
  }

  it('are handed over once when a save asks, and never invented', async () => {
    const draftRef = { current: null as (() => void) | null }
    const { onContentChange } = await edited({ draftRef })
    draftRef.current?.()
    draftRef.current?.()
    expect(onContentChange).toHaveBeenCalledTimes(1)
  })

  it('are handed over on the way out', async () => {
    const { onContentChange, unmount } = await edited({
      draftRef: { current: null },
    })
    unmount()
    expect(onContentChange).toHaveBeenCalledTimes(1)
  })

  it('are dropped when a live edit is cancelled', async () => {
    const { onContentChange, unmount } = await edited()
    unmount()
    // Past the debounce too: a timer left running would bring the edit back.
    await new Promise((resolve) => setTimeout(resolve, 600))
    expect(onContentChange).not.toHaveBeenCalled()
  })
})
