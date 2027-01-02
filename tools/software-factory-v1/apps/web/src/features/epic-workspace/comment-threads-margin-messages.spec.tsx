import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'
import {
  FOUR_HUNDRED_WORD_REPLY,
  TWO_HUNDRED_CHARACTER_WORD,
  message,
  renderMargin,
  thread,
} from './__fixtures__/comment-thread-margin-fixtures'
import {
  ELEMENT_HEIGHT_DESCRIPTORS,
  revealThread,
  stubTruncatedMessages,
} from './__fixtures__/workspace-dom-fixtures'

afterEach(() => {
  for (const [name, descriptor] of ELEMENT_HEIGHT_DESCRIPTORS) {
    if (descriptor === undefined) Reflect.deleteProperty(Element.prototype, name)
    else Object.defineProperty(Element.prototype, name, descriptor)
  }
})

describe('CommentThreadsMargin messages', () => {
  it('cuts a 400 word message after four lines', async () => {
    const user = userEvent.setup()
    renderMargin({ threads: [thread({ messages: [message({ body: FOUR_HUNDRED_WORD_REPLY })] })] })

    await revealThread(user, 'T-01')

    expect(screen.getByTestId('thread-message-M-01')).toHaveClass('cad-comment-clamp-4')
  })

  it('shows the whole message when the reader presses Show the whole message', async () => {
    const user = userEvent.setup()
    stubTruncatedMessages()
    renderMargin({ threads: [thread({ messages: [message({ body: FOUR_HUNDRED_WORD_REPLY })] })] })
    await revealThread(user, 'T-01')

    await user.click(screen.getByRole('button', { name: 'Show the whole message M-01' }))

    expect(screen.getByTestId('thread-message-M-01')).not.toHaveClass('cad-comment-clamp-4')
    expect(screen.getByRole('button', { name: 'Show less of message M-01' })).toHaveAttribute(
      'aria-expanded',
      'true',
    )
  })

  it('cuts the message after four lines again when the reader presses Show less', async () => {
    const user = userEvent.setup()
    stubTruncatedMessages()
    renderMargin({ threads: [thread({ messages: [message({ body: FOUR_HUNDRED_WORD_REPLY })] })] })
    await revealThread(user, 'T-01')
    await user.click(screen.getByRole('button', { name: 'Show the whole message M-01' }))

    await user.click(screen.getByRole('button', { name: 'Show less of message M-01' }))

    expect(screen.getByTestId('thread-message-M-01')).toHaveClass('cad-comment-clamp-4')
  })

  it('offers no Show the whole message button for a message that fits in four lines', async () => {
    const user = userEvent.setup()
    renderMargin({})

    await revealThread(user, 'T-01')

    expect(
      screen.queryByRole('button', { name: /^Show the whole message/ }),
    ).not.toBeInTheDocument()
  })

  it('wraps a two hundred character word inside the plate', async () => {
    const user = userEvent.setup()
    renderMargin({
      threads: [thread({ messages: [message({ body: TWO_HUNDRED_CHARACTER_WORD })] })],
    })

    await revealThread(user, 'T-01')

    expect(screen.getByTestId('thread-message-M-01')).toHaveClass('cad-comment-prose')
  })
})
