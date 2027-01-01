import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import {
  plateWrapper,
  stubBox,
  stubPlateHeights,
  stubWorkspaceSeat,
  revealThread,
} from './__fixtures__/workspace-dom-fixtures'
import { renderMargin, thread } from './__fixtures__/comment-thread-margin-fixtures'

describe('CommentThreadsMargin selected thread', () => {
  it('brings the head of the selected plate to the top of the one scroll seat', () => {
    const margin = renderMargin({ passageTops: { 'T-01': 300 } })
    stubPlateHeights({ 'T-01': 63 })
    const seat = stubWorkspaceSeat(100, 800)
    stubBox(plateWrapper('T-01'), 900, 63)

    margin.rerenderSelectedThread('T-01')

    expect(seat.requests).toStrictEqual([{ top: 800, behavior: 'smooth' }])
  })

  it('leaves the seat alone when the selected plate is already in front of the reader', () => {
    const margin = renderMargin({ passageTops: { 'T-01': 300 } })
    stubPlateHeights({ 'T-01': 63 })
    const seat = stubWorkspaceSeat(100, 800)
    stubBox(plateWrapper('T-01'), 200, 63)

    margin.rerenderSelectedThread('T-01')

    expect(seat.requests).toStrictEqual([{ top: 0, behavior: 'smooth' }])
  })

  it('calls onRevealPassage with the thread whose passage the reader asks for', async () => {
    const user = userEvent.setup()
    const margin = renderMargin({})
    await revealThread(user, 'T-01')

    await user.click(screen.getByRole('button', { name: 'Show the passage' }))

    expect(margin.onRevealPassage).toHaveBeenCalledWith('T-01')
  })

  it('offers no Show the passage button on a thread whose passage is gone', async () => {
    const user = userEvent.setup()
    renderMargin({ threads: [thread({ anchorState: 'detached' })] })
    await revealThread(user, 'T-01')

    expect(screen.queryByRole('button', { name: 'Show the passage' })).toBeNull()
    expect(screen.getByText('Passage changed')).toBeInTheDocument()
  })

  it('keeps a thread folded once the reader folded it while it stays selected', async () => {
    const user = userEvent.setup()
    const margin = renderMargin({})
    margin.rerenderSelectedThread('T-01')
    await user.click(screen.getByRole('button', { name: 'Close the comment' }))

    margin.rerenderSelectedThread('T-01')

    expect(screen.queryByLabelText('Your reply')).toBeNull()
  })

  it('marks no thread as active when the selected thread belongs to another document', () => {
    const margin = renderMargin({})
    const seat = stubWorkspaceSeat(100, 800)

    margin.rerenderSelectedThread('T-99')

    expect(seat.requests).toStrictEqual([])
    expect(screen.getByTestId('thread-card-T-01')).toHaveAttribute('data-comment-active', 'false')
  })

  it('does not scroll to a selected thread that is hidden because it is resolved', () => {
    const margin = renderMargin({ threads: [thread({ status: 'resolved' })] })
    const seat = stubWorkspaceSeat(100, 800)

    margin.rerenderSelectedThread('T-01')

    expect(seat.requests).toStrictEqual([])
    expect(screen.queryByTestId('thread-card-T-01')).toBeNull()
  })
})
