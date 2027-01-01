import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { boardWith, openTicket } from './__fixtures__/board-with'
import { startedRun } from './__fixtures__/started-run'
import { ExecutionBoardColumns, type ExecutionBoardItemsProps } from './execution-board-columns'

const EPIC_TITLES = new Map([['role-check-cache', 'Role Check Cache']])

function renderColumns(
  board: ExecutionBoardItemsProps['board'],
): Pick<ExecutionBoardItemsProps, 'onOpenRun' | 'onOpenTicket'> {
  const onOpenRun = vi.fn<ExecutionBoardItemsProps['onOpenRun']>()
  const onOpenTicket = vi.fn<ExecutionBoardItemsProps['onOpenTicket']>()
  render(
    <ExecutionBoardColumns
      board={board}
      epicTitles={EPIC_TITLES}
      onOpenRun={onOpenRun}
      onOpenTicket={onOpenTicket}
    />,
  )
  return { onOpenRun, onOpenTicket }
}

describe('ExecutionBoardColumns', () => {
  it('explains every column that is empty', () => {
    renderColumns(boardWith({}))

    expect(screen.getAllByRole('region').map((column) => column.textContent)).toStrictEqual([
      'Not started0No open tickets',
      'Implementing0No ticket is being implemented',
      'AI review0No pull request is in review',
      'Your review0No pull request waits for your review',
    ])
  })

  it('says that the open tickets did not load when the factory can’t read GitHub', () => {
    renderColumns(boardWith({ issueTrackerUnavailableReason: 'No network.' }))

    expect(screen.getByRole('region', { name: 'Not started' })).toHaveTextContent(
      'The open tickets did not load',
    )
    expect(screen.queryByText('No open tickets')).not.toBeInTheDocument()
  })

  it('shows the epic, the working time and the pull request of a ticket that is started', () => {
    renderColumns(
      boardWith({
        runs: [
          startedRun({
            boardColumn: 'ai-review',
            epicSlug: 'role-check-cache',
            totalDurationSeconds: 120,
            prNumber: 530,
          }),
        ],
      }),
    )

    const card = within(screen.getByRole('region', { name: 'AI review' })).getByRole('button')

    expect(card).toHaveTextContent('Store the file hashes')
    expect(card).toHaveTextContent('Role Check Cache')
    expect(within(card).getByTitle('How long the agents worked')).toHaveTextContent('2m')
    expect(card).toHaveTextContent('Pull request #530')
  })

  it('leaves out the working time, the pull request and the epic that a ticket does not have', () => {
    renderColumns(boardWith({ runs: [startedRun({ title: undefined, totalDurationSeconds: 0 })] }))

    const card = within(screen.getByRole('region', { name: 'Implementing' })).getByRole('button')

    expect(card).toHaveTextContent('Ticket #511')
    expect(card).toHaveTextContent('No epic')
    expect(within(card).queryByTitle('How long the agents worked')).not.toBeInTheDocument()
    expect(card).not.toHaveTextContent('Pull request')
  })

  it('opens the ticket that is started when the person presses its card', async () => {
    const user = userEvent.setup()
    const { onOpenRun } = renderColumns(boardWith({ runs: [startedRun({})] }))

    await user.click(screen.getByRole('button', { name: /Store the file hashes/ }))

    expect(onOpenRun).toHaveBeenCalledExactlyOnceWith('issue-511')
  })

  it('opens the ticket that is not started when the person presses its card', async () => {
    const user = userEvent.setup()
    const { onOpenTicket } = renderColumns(boardWith({ tickets: [openTicket()] }))

    await user.click(screen.getByRole('button', { name: /Store the result of a role check/ }))

    expect(onOpenTicket).toHaveBeenCalledExactlyOnceWith(512)
  })

  it('shows why a blocked ticket has to wait', () => {
    renderColumns(
      boardWith({ tickets: [openTicket({ readiness: 'blocked', waitsFor: ['#511'] })] }),
    )

    expect(
      within(screen.getByRole('region', { name: 'Not started' })).getByRole('button'),
    ).toHaveTextContent(/Blocked.*Waits for #511\./)
  })
})
