import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { SUBMIT_KEYSTROKES } from './__fixtures__/comment-thread-margin-fixtures'
import { CommentComposer } from './comment-composer'

function renderComposer(): {
  readonly onSubmit: ReturnType<typeof vi.fn>
  readonly onValueChange: ReturnType<typeof vi.fn>
} {
  const onSubmit = vi.fn()
  const onValueChange = vi.fn()
  render(
    <CommentComposer
      label="Your reply"
      value="Keep the title"
      placeholder="Write a reply"
      onSubmit={onSubmit}
      onValueChange={onValueChange}
    />,
  )
  return { onSubmit, onValueChange }
}

describe('CommentComposer', () => {
  it('reports the whole text after every key', async () => {
    const { onValueChange } = renderComposer()

    await userEvent.type(screen.getByRole('textbox', { name: 'Your reply' }), '.')

    expect(onValueChange).toHaveBeenCalledWith('Keep the title.')
  })

  it.each(SUBMIT_KEYSTROKES)('submits on $label', async ({ keystroke }) => {
    const { onSubmit, onValueChange } = renderComposer()

    await userEvent.type(screen.getByRole('textbox', { name: 'Your reply' }), keystroke)

    expect(onSubmit).toHaveBeenCalledTimes(1)
    expect(onValueChange).not.toHaveBeenCalled()
  })

  it('starts a new line on Enter alone', async () => {
    const { onSubmit, onValueChange } = renderComposer()

    await userEvent.type(screen.getByRole('textbox', { name: 'Your reply' }), '{Enter}')

    expect(onSubmit).not.toHaveBeenCalled()
    expect(onValueChange).toHaveBeenCalledWith('Keep the title\n')
  })
})
