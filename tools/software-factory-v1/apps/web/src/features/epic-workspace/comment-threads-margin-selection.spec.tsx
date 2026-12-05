import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import {
  plateWrapper,
  stubBox,
  stubPlateHeights,
  stubWorkspaceSeat,
} from './__fixtures__/workspace-dom-fixtures'
import {
  discussionThreads,
  renderMargin,
  thread,
} from './__fixtures__/comment-thread-margin-fixtures'

describe('CommentThreadsMargin', () => {
  it('brings the head of the selected plate to the top of the one scroll seat', () => {
    const margin = renderMargin({ passageTops: { 'T-01': 300 } })
    stubPlateHeights({ 'T-01': 63 })
    const seat = stubWorkspaceSeat(100, 800)
    stubBox(plateWrapper('T-01'), 900, 63)

    margin.rerenderSelectedThread('T-01')

    expect(seat.requests).toStrictEqual([{ top: 788, behavior: 'smooth' }])
  })

  it('leaves the seat alone when the selected plate is already in front of the reader', () => {
    const margin = renderMargin({ passageTops: { 'T-01': 300 } })
    stubPlateHeights({ 'T-01': 63 })
    const seat = stubWorkspaceSeat(100, 800)
    stubBox(plateWrapper('T-01'), 200, 63)

    margin.rerenderSelectedThread('T-01')

    expect(seat.requests).toStrictEqual([{ top: 0, behavior: 'smooth' }])
  })

  it('opens the passage of a plate from the margin, so the same thread is one click away from the text', async () => {
    const user = userEvent.setup()
    const margin = renderMargin({})

    await user.click(screen.getByRole('button', { name: 'Show the passage for T-01' }))

    expect(margin.onRevealPassage).toHaveBeenCalledWith('T-01')
  })

  it('offers no passage on a thread whose passage is gone', () => {
    renderMargin({ threads: [thread({ anchorState: 'detached' })] })

    expect(screen.queryByRole('button', { name: 'Show the passage for T-01' })).toBeNull()
    expect(screen.getByText('PASSAGE GONE')).toBeInTheDocument()
  })
})

describe('the discussion the reader is looking at', () => {
  it('forwards show-resolved toggle choice to parent workspace callback', async () => {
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

  it('leaves a thread folded once the reader has folded it, for as long as it stays the selection', async () => {
    const user = userEvent.setup()
    const margin = renderMargin({})
    margin.rerenderSelectedThread('T-01')
    await user.click(screen.getByRole('button', { name: 'Hide thread T-01' }))

    margin.rerenderSelectedThread('T-01')

    expect(screen.queryByLabelText('Reply to T-01')).toBeNull()
  })

  it('selects nothing when the click names a thread the open document does not hold', () => {
    const margin = renderMargin({})
    const seat = stubWorkspaceSeat(100, 800)

    margin.rerenderSelectedThread('T-99')

    expect(seat.requests).toStrictEqual([])
    expect(screen.getByTestId('thread-card-T-01')).toHaveAttribute('data-comment-active', 'false')
  })

  it('moves no seat for a thread whose plate the margin is not showing', () => {
    const margin = renderMargin({ threads: [thread({ status: 'resolved' })] })
    const seat = stubWorkspaceSeat(100, 800)

    margin.rerenderSelectedThread('T-01')

    expect(seat.requests).toStrictEqual([])
    expect(screen.queryByTestId('thread-card-T-01')).toBeNull()
  })
})
