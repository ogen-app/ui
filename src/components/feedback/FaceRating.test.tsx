import { useState } from 'react'
import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { FaceRating } from './FaceRating'

function Rated() {
  const [value, setValue] = useState<number | null>(null)
  return <FaceRating value={value} onChange={setValue} label="Rate" clearable />
}

describe('FaceRating', () => {
  it('is one Tab stop, and the arrows move the choice and the focus', () => {
    render(<Rated />)
    const faces = screen.getAllByRole('radio')
    expect(faces.map((f) => f.tabIndex)).toEqual([0, -1, -1, -1, -1])

    faces[0].focus()
    fireEvent.keyDown(faces[0], { key: 'ArrowRight' })
    expect(screen.getByRole('radio', { name: 'Meh' })).toHaveAttribute(
      'aria-checked',
      'true',
    )
    expect(document.activeElement).toBe(faces[1])
    expect(faces.map((f) => f.tabIndex)).toEqual([-1, 0, -1, -1, -1])
  })

  it('wraps round at both ends', () => {
    render(<Rated />)
    const faces = screen.getAllByRole('radio')
    fireEvent.keyDown(faces[0], { key: 'ArrowLeft' })
    expect(screen.getByRole('radio', { name: 'Love it' })).toHaveAttribute(
      'aria-checked',
      'true',
    )
    expect(document.activeElement).toBe(faces[4])

    fireEvent.keyDown(faces[4], { key: 'ArrowRight' })
    expect(screen.getByRole('radio', { name: 'Bad' })).toHaveAttribute(
      'aria-checked',
      'true',
    )
    expect(document.activeElement).toBe(faces[0])
  })

  it('clears an optional rating when the chosen face is pressed again', () => {
    render(<Rated />)
    const great = screen.getByRole('radio', { name: 'Great' })
    fireEvent.click(great)
    expect(great).toHaveAttribute('aria-checked', 'true')
    fireEvent.click(great)
    expect(great).toHaveAttribute('aria-checked', 'false')
  })
})
