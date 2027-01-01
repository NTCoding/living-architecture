import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { message } from './__fixtures__/comment-thread-margin-fixtures'
import {
  ELEMENT_HEIGHT_DESCRIPTORS,
  stubTruncatedMessages,
} from './__fixtures__/workspace-dom-fixtures'
import { CommentMessage, commentAuthorName } from './comment-message'

afterEach(() => {
  for (const [name, descriptor] of ELEMENT_HEIGHT_DESCRIPTORS) {
    if (descriptor === undefined) Reflect.deleteProperty(Element.prototype, name)
    else Object.defineProperty(Element.prototype, name, descriptor)
  }
})

describe('commentAuthorName', () => {
  it.each([
    { author: 'agent' as const, name: 'Agent' },
    { author: 'human' as const, name: 'You' },
  ])('calls the author $author “$name”', ({ author, name }) => {
    expect(commentAuthorName(author)).toBe(name)
  })
})

describe('CommentMessage', () => {
  it('shows who wrote the message', () => {
    render(
      <CommentMessage
        message={message({ author: 'agent', body: 'Plainer wording below.' })}
        shortened
        onResized={vi.fn()}
      />,
    )

    expect(screen.getByText('Agent')).toBeInTheDocument()
    expect(screen.getByText('Plainer wording below.')).toBeInTheDocument()
  })

  it('offers the rest of a shortened message that is too long', () => {
    stubTruncatedMessages()
    const onResized = vi.fn()

    render(<CommentMessage message={message({})} shortened onResized={onResized} />)

    expect(screen.getByRole('button', { name: 'Show all' })).toHaveAttribute(
      'aria-expanded',
      'false',
    )
    expect(onResized).toHaveBeenCalledTimes(1)
  })

  it('reports that its height changed when the person shows all of it', async () => {
    stubTruncatedMessages()
    const onResized = vi.fn()
    render(<CommentMessage message={message({})} shortened onResized={onResized} />)
    onResized.mockClear()

    await userEvent.click(screen.getByRole('button', { name: 'Show all' }))

    expect(screen.getByRole('button', { name: 'Show less' })).toBeInTheDocument()
    expect(onResized).toHaveBeenCalledTimes(1)
  })

  it('shows all of a long message at once when it isn’t shortened', () => {
    stubTruncatedMessages()

    render(<CommentMessage message={message({})} shortened={false} onResized={vi.fn()} />)

    expect(screen.getByTestId('thread-message-M-01')).not.toHaveClass('cad-comment-clamp-4')
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })
})
