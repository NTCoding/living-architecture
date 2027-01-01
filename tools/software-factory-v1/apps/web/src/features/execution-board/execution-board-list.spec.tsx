import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { boardWith, openTicket } from './__fixtures__/board-with'
import { startedRun } from './__fixtures__/started-run'
import type { ExecutionBoardItemsProps } from './execution-board-columns'
import { ExecutionBoardList } from './execution-board-list'

const EPIC_TITLES = new Map([['role-check-cache', 'Role Check Cache']])

function renderList(
  board: ExecutionBoardItemsProps['board'],
): Pick<ExecutionBoardItemsProps, 'onOpenRun' | 'onOpenTicket'> {
  const onOpenRun = vi.fn<ExecutionBoardItemsProps['onOpenRun']>()
  const onOpenTicket = vi.fn<ExecutionBoardItemsProps['onOpenTicket']>()
  render(
    <ExecutionBoardList
      board={board}
      epicTitles={EPIC_TITLES}
      onOpenRun={onOpenRun}
      onOpenTicket={onOpenTicket}
    />,
  )
  return { onOpenRun, onOpenTicket }
}

function cellsOfFirstRow(table: string): (string | null)[] {
  return within(screen.getByRole('region', { name: table }))
    .getAllByRole('cell')
    .map((cell) => cell.textContent)
}

describe('ExecutionBoardList', () => {
  it('shows a ticket that is started with its epic, status, step and time', () => {
    renderList(
      boardWith({
        runs: [startedRun({ epicSlug: 'role-check-cache', totalDurationSeconds: 120 })],
      }),
    )

    expect(cellsOfFirstRow('Tickets that you started')).toStrictEqual([
      '#511',
      'Store the file hashes',
      'Role Check Cache',
      'Working',
      'Implementing',
      '2m 0s',
      '',
    ])
  })

  it('says so when a ticket that is started has no title and no epic', () => {
    renderList(boardWith({ runs: [startedRun({ title: undefined })] }))

    expect(cellsOfFirstRow('Tickets that you started').slice(0, 3)).toStrictEqual([
      '#511',
      'No title',
      'No epic',
    ])
  })

  it.each([
    { ticket: {}, status: 'Ready to start', reason: '–' },
    {
      ticket: { readiness: 'blocked', waitsFor: ['#511'] },
      status: 'Blocked',
      reason: 'Waits for #511.',
    },
  ] as const)('shows “$reason” as the reason to wait when a ticket is “$status”', (example) => {
    renderList(boardWith({ tickets: [openTicket(example.ticket)] }))

    expect(cellsOfFirstRow('Tickets that are not started')).toStrictEqual([
      '#512',
      'Store the result of a role check by hash',
      'No epic',
      example.status,
      example.reason,
      '',
    ])
  })

  it('leaves out a table that has no tickets', () => {
    renderList(boardWith({ tickets: [openTicket()] }))

    expect(
      screen.getAllByRole('region').map((table) => table.getAttribute('aria-label')),
    ).toStrictEqual(['Tickets that are not started'])
  })

  it('opens the ticket of the row that the person presses', async () => {
    const user = userEvent.setup()
    const { onOpenRun, onOpenTicket } = renderList(
      boardWith({ runs: [startedRun({})], tickets: [openTicket()] }),
    )

    await user.click(screen.getByRole('button', { name: '#511' }))
    await user.click(screen.getByRole('button', { name: '#512' }))

    expect(onOpenRun).toHaveBeenCalledExactlyOnceWith('issue-511')
    expect(onOpenTicket).toHaveBeenCalledExactlyOnceWith(512)
  })
})
