import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import {
  DISCUSSION_THREAD_COUNT,
  OPEN_THREADS_IN_DISCUSSION,
  RESOLVED_THREADS_IN_DISCUSSION,
  discussionThreads,
  renderMargin,
  thread,
} from './__fixtures__/comment-thread-margin-fixtures'
import { openFullThread, revealThread } from './__fixtures__/workspace-dom-fixtures'

describe('CommentThreadsMargin resolved threads', () => {
  it('counts the 25 threads of the document in its header', () => {
    renderMargin({ threads: discussionThreads() })

    expect(screen.getByText('Threads (25)')).toBeInTheDocument()
  })

  it('counts the 16 threads that are still open', () => {
    renderMargin({ threads: discussionThreads() })

    expect(screen.getByText(`${String(OPEN_THREADS_IN_DISCUSSION)} open`)).toBeInTheDocument()
  })

  it('shows only the open threads until the reader asks for the resolved ones', () => {
    renderMargin({ threads: discussionThreads() })

    expect(screen.getAllByRole('button', { name: /^Focus thread/ })).toHaveLength(
      OPEN_THREADS_IN_DISCUSSION,
    )
    expect(screen.queryByText('RESOLVED')).not.toBeInTheDocument()
  })

  it('shows the nine resolved threads when the reader presses Show resolved', async () => {
    const user = userEvent.setup()
    renderMargin({ threads: discussionThreads() })

    await user.click(screen.getByRole('button', { name: 'Show resolved (9)' }))

    expect(screen.getAllByTestId(/^thread-card-/)).toHaveLength(DISCUSSION_THREAD_COUNT)
    expect(screen.getAllByText('RESOLVED')).toHaveLength(RESOLVED_THREADS_IN_DISCUSSION)
  })

  it('hides the nine resolved threads again when the reader presses Hide resolved', async () => {
    const user = userEvent.setup()
    renderMargin({ threads: discussionThreads() })
    await user.click(screen.getByRole('button', { name: 'Show resolved (9)' }))

    await user.click(screen.getByRole('button', { name: 'Hide resolved (9)' }))

    expect(screen.getAllByTestId(/^thread-card-/)).toHaveLength(OPEN_THREADS_IN_DISCUSSION)
    expect(screen.getByRole('button', { name: 'Show resolved (9)' })).toHaveAttribute(
      'aria-pressed',
      'false',
    )
  })

  it('calls onShowResolvedChange with true when the reader presses Show resolved', async () => {
    const user = userEvent.setup()
    const onShowResolvedChange = vi.fn()
    renderMargin({
      threads: discussionThreads(),
      showResolved: false,
      onShowResolvedChange,
    })

    await user.click(screen.getByRole('button', { name: 'Show resolved (9)' }))

    expect(onShowResolvedChange).toHaveBeenCalledWith(true)
  })

  it('shows a resolved thread as a folded row with its id and the word RESOLVED', async () => {
    const user = userEvent.setup()
    renderMargin({ threads: [thread({ status: 'resolved' })] })

    await user.click(screen.getByRole('button', { name: 'Show resolved (1)' }))

    const plate = within(screen.getByTestId('thread-card-T-01'))
    expect(plate.getByRole('button', { name: 'Show thread T-01' })).toHaveAttribute(
      'aria-expanded',
      'false',
    )
    expect(plate.getByText('T-01')).toBeInTheDocument()
    expect(plate.getByText('RESOLVED')).toBeInTheDocument()
  })

  it('offers no Focus thread button on a resolved thread', async () => {
    const user = userEvent.setup()
    renderMargin({ threads: [thread({ status: 'resolved' })] })

    await user.click(screen.getByRole('button', { name: 'Show resolved (1)' }))

    expect(screen.getByTestId('thread-card-T-01')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Focus thread T-01' })).not.toBeInTheDocument()
  })

  it('recesses the plate of a resolved thread', async () => {
    const user = userEvent.setup()
    renderMargin({ threads: [thread({ status: 'resolved' })] })

    await user.click(screen.getByRole('button', { name: 'Show resolved (1)' }))

    expect(screen.getByTestId('thread-card-T-01')).toHaveClass('cad-callout-halo-recessed')
  })

  it('shows the messages of a resolved thread when the reader unfolds it', async () => {
    const user = userEvent.setup()
    renderMargin({ threads: [thread({ status: 'resolved' })] })
    await user.click(screen.getByRole('button', { name: 'Show resolved (1)' }))

    await revealThread(user, 'T-01')

    expect(
      within(screen.getByTestId('thread-card-T-01')).getByText('2 messages'),
    ).toBeInTheDocument()
  })

  it('leaves a resolved thread resolved when the reader unfolds it', async () => {
    const user = userEvent.setup()
    const handlers = renderMargin({ threads: [thread({ status: 'resolved' })] })
    await user.click(screen.getByRole('button', { name: 'Show resolved (1)' }))

    await revealThread(user, 'T-01')

    expect(screen.getByRole('button', { name: 'Reopen' })).toBeInTheDocument()
    expect(handlers.onReopenThread).not.toHaveBeenCalled()
  })

  it('calls onResolveThread when the reader presses Resolve on a plate', async () => {
    const user = userEvent.setup()
    const handlers = renderMargin({})

    await revealThread(user, 'T-01')
    await user.click(screen.getByRole('button', { name: 'Resolve' }))

    expect(handlers.onResolveThread).toHaveBeenCalledWith('T-01')
  })

  it('calls onResolveThread when the reader presses Resolve in the full thread', async () => {
    const user = userEvent.setup()
    const handlers = renderMargin({})

    await openFullThread(user, 'T-01')
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Resolve' }))
    expect(handlers.onResolveThread).toHaveBeenCalledWith('T-01')
  })

  it('calls onReopenThread when the reader presses Reopen on a plate', async () => {
    const user = userEvent.setup()
    const handlers = renderMargin({ threads: [thread({ status: 'resolved' })] })

    await user.click(screen.getByRole('button', { name: 'Show resolved (1)' }))
    await revealThread(user, 'T-01')
    await user.click(screen.getByRole('button', { name: 'Reopen' }))

    expect(handlers.onReopenThread).toHaveBeenCalledWith('T-01')
  })

  it('calls onReopenThread when the reader presses Reopen in the full thread', async () => {
    const user = userEvent.setup()
    const handlers = renderMargin({ threads: [thread({ status: 'resolved' })] })

    await user.click(screen.getByRole('button', { name: 'Show resolved (1)' }))
    await revealThread(user, 'T-01')
    await user.click(screen.getByRole('button', { name: 'Open T-01 full size' }))
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Reopen' }))

    expect(handlers.onReopenThread).toHaveBeenCalledWith('T-01')
  })
})
