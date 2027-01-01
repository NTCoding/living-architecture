import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { SUBMIT_KEYSTROKES, renderMargin } from './__fixtures__/comment-thread-margin-fixtures'
import { openFullThread, revealThread } from './__fixtures__/workspace-dom-fixtures'

describe('CommentThreadsMargin replies', () => {
  it('sends nothing when the reader presses Reply on an empty box', async () => {
    const user = userEvent.setup()
    const handlers = renderMargin({})
    await revealThread(user, 'T-01')

    await user.click(screen.getByRole('button', { name: 'Reply' }))

    expect(handlers.onReplyThread).not.toHaveBeenCalled()
  })

  it('sends the words in the box when the reader presses Reply', async () => {
    const user = userEvent.setup()
    const handlers = renderMargin({})
    await revealThread(user, 'T-01')

    await user.type(screen.getByLabelText('Your reply'), 'Ruler ticks confirmed.')
    await user.click(screen.getByRole('button', { name: 'Reply' }))

    expect(handlers.onReplyThread).toHaveBeenCalledWith('T-01', 'Ruler ticks confirmed.')
  })

  it('sends no reply while the workspace is busy', async () => {
    const user = userEvent.setup()
    const handlers = renderMargin({ busy: true })

    await revealThread(user, 'T-01')
    await user.type(screen.getByLabelText('Your reply'), 'Dropped while busy.')
    await user.click(screen.getByRole('button', { name: 'Reply' }))

    expect(handlers.onReplyThread).not.toHaveBeenCalled()
  })

  it('sends nothing on Alt+Enter while the reply box holds no words', async () => {
    const user = userEvent.setup()
    const handlers = renderMargin({})

    await revealThread(user, 'T-01')
    await user.click(screen.getByLabelText('Your reply'))
    await user.keyboard('{Alt>}{Enter}{/Alt}')

    expect(handlers.onReplyThread).not.toHaveBeenCalled()
  })

  it('disables Reply in the full thread while the box is empty', async () => {
    const user = userEvent.setup()
    renderMargin({})

    await openFullThread(user, 'T-01')

    expect(within(screen.getByRole('dialog')).getByRole('button', { name: 'Reply' })).toBeDisabled()
  })

  it('sends the words in the box of the full thread when the reader presses Reply', async () => {
    const user = userEvent.setup()
    const handlers = renderMargin({})
    await openFullThread(user, 'T-01')

    await user.type(
      within(screen.getByRole('dialog')).getByLabelText('Your reply'),
      'Answered in the modal.',
    )
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Reply' }))

    expect(handlers.onReplyThread).toHaveBeenCalledWith('T-01', 'Answered in the modal.')
  })

  it('takes a reply in a text box of several lines', async () => {
    const user = userEvent.setup()
    renderMargin({})

    await revealThread(user, 'T-01')

    const composer = screen.getByLabelText('Your reply')
    expect(composer.tagName).toBe('TEXTAREA')
    expect(composer).toHaveClass('cad-comment-composer')
  })

  it('starts a new line in the reply on Enter instead of sending it', async () => {
    const user = userEvent.setup()
    const handlers = renderMargin({})
    await revealThread(user, 'T-01')
    const composer = screen.getByLabelText('Your reply')

    await user.type(composer, 'Outer ring{Enter}inner reticle')

    expect(composer).toHaveValue('Outer ring\ninner reticle')
    expect(handlers.onReplyThread).not.toHaveBeenCalled()
  })

  it.each(SUBMIT_KEYSTROKES)(
    'sends a reply of two lines as two lines on $label',
    async ({ keystroke }) => {
      const user = userEvent.setup()
      const handlers = renderMargin({})

      await revealThread(user, 'T-01')
      const composer = screen.getByLabelText('Your reply')
      await user.click(composer)
      await user.type(composer, 'Outer ring{Enter}inner reticle')
      await user.keyboard(keystroke)

      expect(handlers.onReplyThread).toHaveBeenCalledWith('T-01', 'Outer ring\ninner reticle')
    },
  )

  it('sends the reply from the full thread on Alt+Enter', async () => {
    const user = userEvent.setup()
    const handlers = renderMargin({})

    await openFullThread(user, 'T-01')
    const composer = within(screen.getByRole('dialog')).getByLabelText('Your reply')
    await user.click(composer)
    await user.type(composer, 'Answered in the modal.')
    await user.keyboard('{Alt>}{Enter}{/Alt}')

    expect(handlers.onReplyThread).toHaveBeenCalledWith('T-01', 'Answered in the modal.')
  })
})
