import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { ClosedCommentsTab } from './closed-comments-tab'

describe('ClosedCommentsTab', () => {
  it.each([
    { openCommentCount: 0, label: 'Comments' },
    { openCommentCount: 1, label: '1 open comment' },
    { openCommentCount: 2, label: '2 open comments' },
  ])('shows “$label” for $openCommentCount open comments', async ({ openCommentCount, label }) => {
    const onOpen = vi.fn()
    render(<ClosedCommentsTab openCommentCount={openCommentCount} onOpen={onOpen} />)

    await userEvent.click(screen.getByRole('button', { name: label }))

    expect(onOpen).toHaveBeenCalledTimes(1)
  })
})
