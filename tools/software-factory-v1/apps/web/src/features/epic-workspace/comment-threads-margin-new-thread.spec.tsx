import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { PASSAGE, renderMargin, thread } from './__fixtures__/comment-thread-margin-fixtures'

describe('CommentThreadsMargin new thread', () => {
  it('names the section of the selected passage on the new thread', () => {
    renderMargin({ threads: [], draftAnchor: PASSAGE })

    expect(
      within(screen.getByTestId('new-thread-card')).getByText(
        'NEW THREAD · § PRD: Software Factory UX',
      ),
    ).toBeInTheDocument()
  })

  it('quotes the selected passage on the new thread', () => {
    renderMargin({ threads: [], draftAnchor: PASSAGE })

    expect(
      within(screen.getByTestId('new-thread-card')).getByText('“refractive frosted glass panels”'),
    ).toBeInTheDocument()
  })

  it('calls onCreateThread with the words the reader posts', async () => {
    const user = userEvent.setup()
    const handlers = renderMargin({ threads: [], draftAnchor: PASSAGE })

    await user.type(screen.getByLabelText('New comment body'), 'Tie the ruler to the flow node.')
    await user.click(screen.getByRole('button', { name: 'Post the comment' }))

    expect(handlers.onCreateThread).toHaveBeenCalledWith('Tie the ruler to the flow node.')
  })

  it('opens the new thread without a button to fold it', () => {
    renderMargin({ threads: [thread({})], draftAnchor: PASSAGE })

    const draftPlate = within(screen.getByTestId('new-thread-card'))
    expect(draftPlate.getByLabelText('New comment body')).toBeInTheDocument()
    expect(draftPlate.queryByRole('button', { name: /^Show thread/ })).not.toBeInTheDocument()
  })

  it('keeps the other threads folded while a new thread is open', () => {
    renderMargin({ threads: [thread({})], draftAnchor: PASSAGE })

    expect(screen.getByRole('button', { name: 'Show thread T-01' })).toBeInTheDocument()
  })

  it('calls onCancelDraftThread when the reader presses Cancel', async () => {
    const user = userEvent.setup()
    const handlers = renderMargin({ threads: [], draftAnchor: PASSAGE })

    await user.click(screen.getByRole('button', { name: 'Cancel' }))

    expect(handlers.onCancelDraftThread).toHaveBeenCalledTimes(1)
  })

  it('does not post a new thread that has no words', async () => {
    const user = userEvent.setup()
    const empty = renderMargin({ threads: [], draftAnchor: PASSAGE })

    await user.click(screen.getByRole('button', { name: 'Post the comment' }))

    expect(empty.onCreateThread).not.toHaveBeenCalled()
  })

  it('does not post a new thread while the workspace is busy', async () => {
    const user = userEvent.setup()
    const busy = renderMargin({ threads: [], draftAnchor: PASSAGE, busy: true })

    await user.type(screen.getByLabelText('New comment body'), 'Written while busy.')
    await user.click(screen.getByRole('button', { name: 'Post the comment' }))

    expect(busy.onCreateThread).not.toHaveBeenCalled()
  })
})
