import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { message, renderMargin, thread } from './__fixtures__/comment-thread-margin-fixtures'

describe('CommentThreadsMargin unread badges', () => {
  it('shows the count of messages created after the read mark', () => {
    renderMargin({
      threads: [
        thread({
          lastReadMessageId: 'M-01',
          messages: [
            message({}),
            message({ id: 'M-02', author: 'agent', body: 'Plainer wording below.' }),
            message({ id: 'M-03', body: 'Keep the second line.' }),
          ],
        }),
      ],
    })

    expect(screen.getByTestId('thread-unread-T-01')).toHaveTextContent('2 new')
  })

  it('shows no unread chip on a thread whose read mark is at the newest message', () => {
    renderMargin({ threads: [thread({ lastReadMessageId: 'M-02' })] })

    expect(screen.queryByTestId('thread-unread-T-01')).not.toBeInTheDocument()
  })

  it('shows no unread chip on a thread that has no read mark', () => {
    renderMargin({ threads: [thread({})] })

    expect(screen.queryByTestId('thread-unread-T-01')).not.toBeInTheDocument()
  })

  it('marks the thread read when the reader opens it', async () => {
    const user = userEvent.setup()
    const margin = renderMargin({ threads: [thread({ lastReadMessageId: 'M-01' })] })

    await user.click(screen.getByRole('button', { name: 'Show thread T-01' }))

    expect(margin.onMarkThreadRead).toHaveBeenCalledWith('T-01')
  })

  it('drops the unread chip once opening the thread has marked it read', async () => {
    const user = userEvent.setup()
    const unread = thread({ lastReadMessageId: 'M-01' })
    const margin = renderMargin({ threads: [unread] })
    expect(screen.getByTestId('thread-unread-T-01')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Show thread T-01' }))
    margin.rerenderThreads([thread({ lastReadMessageId: 'M-02' })])

    expect(screen.queryByTestId('thread-unread-T-01')).not.toBeInTheDocument()
  })
})
