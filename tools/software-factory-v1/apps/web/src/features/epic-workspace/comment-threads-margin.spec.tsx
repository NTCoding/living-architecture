import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { message, renderMargin, thread } from './__fixtures__/comment-thread-margin-fixtures'
import { openFullThread, revealThread, threadCard } from './__fixtures__/workspace-dom-fixtures'

describe('CommentThreadsMargin', () => {
  it('counts the open comments of the document in the margin header', () => {
    renderMargin({
      threads: [
        thread({}),
        thread({ id: 'T-02', anchorState: 'detached', messages: [message({ id: 'M-03' })] }),
      ],
    })

    expect(screen.getByText('2 open')).toBeInTheDocument()
    expect(screen.getAllByRole('article')).toHaveLength(2)
  })

  it('shows only the threads of the document that is open', () => {
    renderMargin({
      docType: 'architecture',
      threads: [thread({}), thread({ id: 'A-01', docType: 'architecture' })],
    })

    expect(screen.getByText('1 open')).toBeInTheDocument()
    expect(screen.getByTestId('thread-card-A-01')).toBeInTheDocument()
    expect(screen.queryByTestId('thread-card-T-01')).not.toBeInTheDocument()
  })

  it('counts the replies of a closed comment', () => {
    renderMargin({})

    expect(within(screen.getByTestId('thread-card-T-01')).getByText('1 reply')).toBeInTheDocument()
  })

  it('tells assistive technology a plate is folded until the reader opens it', () => {
    renderMargin({})

    expect(threadCard('T-01').getByRole('button')).toHaveAttribute('aria-expanded', 'false')
  })

  it('replaces the closed plate by a button that closes the comment once it is open', async () => {
    const user = userEvent.setup()
    renderMargin({})

    await user.click(threadCard('T-01').getByRole('button'))

    expect(threadCard('T-01').queryByRole('button', { expanded: false })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Close the comment' })).toBeInTheDocument()
  })

  it('shows the messages of a thread once its plate is open', async () => {
    const user = userEvent.setup()
    renderMargin({})

    await revealThread(user, 'T-01')

    expect(screen.getByText('Plainer wording below.')).toBeInTheDocument()
  })

  it('quotes the passage of a thread once its plate is open', async () => {
    const user = userEvent.setup()
    renderMargin({})

    await revealThread(user, 'T-01')

    expect(screen.getByText('refractive frosted glass panels')).toBeInTheDocument()
  })

  it('offers a reply box once the plate of a thread is open', async () => {
    const user = userEvent.setup()
    renderMargin({})

    await revealThread(user, 'T-01')

    expect(screen.getByLabelText('Your reply')).toBeInTheDocument()
  })

  it('highlights Reply as the main action once the reply has words', async () => {
    const user = userEvent.setup()
    renderMargin({})
    await revealThread(user, 'T-01')

    await user.type(screen.getByLabelText('Your reply'), 'Agreed.')

    expect(screen.getByRole('button', { name: 'Reply' })).toHaveClass('bg-[var(--cad-action)]')
    expect(screen.getByRole('button', { name: 'Resolve' })).toHaveClass('bg-white')
  })

  it('opens only the plate the reader unfolds', async () => {
    const user = userEvent.setup()
    renderMargin({ threads: [thread({}), thread({ id: 'T-02' })] })

    await revealThread(user, 'T-01')

    expect(
      within(screen.getByTestId('thread-card-T-01')).getByText('Plainer wording below.'),
    ).toBeInTheDocument()
    expect(
      within(screen.getByTestId('thread-card-T-02')).queryByText('Plainer wording below.'),
    ).not.toBeInTheDocument()
  })

  it('folds an open plate when the reader presses Close the comment', async () => {
    const user = userEvent.setup()
    renderMargin({ threads: [thread({}), thread({ id: 'T-02' })] })

    await revealThread(user, 'T-01')
    await user.click(screen.getByRole('button', { name: 'Close the comment' }))

    const plate = within(screen.getByTestId('thread-card-T-01'))
    expect(plate.getByRole('button')).toHaveAttribute('aria-expanded', 'false')
    expect(plate.queryByLabelText('Your reply')).not.toBeInTheDocument()
  })

  it('folds every plate again after the margin remounts', async () => {
    const user = userEvent.setup()
    const margin = renderMargin({})

    await revealThread(user, 'T-01')
    expect(screen.getByLabelText('Your reply')).toBeInTheDocument()

    margin.unmount()
    renderMargin({})

    expect(threadCard('T-01').getByRole('button')).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByLabelText('Your reply')).not.toBeInTheDocument()
  })

  it('says on a detached comment that its passage changed', () => {
    renderMargin({ threads: [thread({ anchorState: 'detached' })] })

    expect(screen.getByText('Passage changed')).toBeInTheDocument()
  })

  it('counts no replies on a comment that nobody answered', () => {
    renderMargin({ threads: [thread({ messages: [message({ id: 'M-03' })] })] })

    expect(screen.queryByText(/repl/)).not.toBeInTheDocument()
  })

  it('marks only the plate of the selected thread as active', () => {
    renderMargin({ threads: [thread({}), thread({ id: 'T-02' })], selectedThreadId: 'T-01' })

    expect(screen.getByTestId('thread-card-T-01')).toHaveClass('cad-comment-plate-active')
    expect(screen.getByTestId('thread-card-T-01')).toHaveAttribute('data-comment-active', 'true')
    expect(screen.getByTestId('thread-card-T-02')).toHaveAttribute('data-comment-active', 'false')
  })

  it('calls onCollapse when the reader presses Hide the comments', async () => {
    const user = userEvent.setup()
    const handlers = renderMargin({})

    await user.click(screen.getByRole('button', { name: 'Hide the comments' }))

    expect(handlers.onCollapse).toHaveBeenCalledTimes(1)
  })

  it('opens the full thread when the reader presses Open full size', async () => {
    const user = userEvent.setup()
    renderMargin({})

    await openFullThread(user, 'T-01')

    const dialog = screen.getByRole('dialog')
    expect(
      within(dialog).getByText('On the passage “refractive frosted glass panels”'),
    ).toBeInTheDocument()
    expect(within(dialog).getByText('Say it plainer.')).toBeInTheDocument()
  })

  it('closes the full thread when the reader presses Close', async () => {
    const user = userEvent.setup()
    renderMargin({})

    await openFullThread(user, 'T-01')
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Close' }))

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('shows the first words of a closed comment without its replies', () => {
    renderMargin({})

    const card = threadCard('T-01')
    expect(card.getByText('Say it plainer.')).toBeInTheDocument()
    expect(card.queryByText('Plainer wording below.')).not.toBeInTheDocument()
  })

  it('calls onSelectThread when the reader opens a comment', async () => {
    const user = userEvent.setup()
    const handlers = renderMargin({})

    await revealThread(user, 'T-01')

    expect(handlers.onSelectThread).toHaveBeenCalledWith('T-01')
  })

  it('explains how to comment when the document has no comments', () => {
    renderMargin({ threads: [] })

    expect(
      screen.getByText('Select a passage in the document to comment on it.'),
    ).toBeInTheDocument()
    expect(screen.queryByRole('article')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /resolved/ })).not.toBeInTheDocument()
  })
})
