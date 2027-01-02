import type {
  ExecutionBoard,
  TicketToBuild,
} from '@software-factory/kanban-boards-published-language'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { FactoryClientProvider } from '../../runtime/factory-context'
import type { LocalFactoryClient } from '../../runtime/local-factory-client'
import { clientWithRun } from './__fixtures__/client-with-run'
import { QueuedTicketPage } from './queued-ticket-page'

const TICKET: TicketToBuild = {
  issueNumber: 512,
  title: 'Store the result of a role check',
  issueUrl: 'https://github.com/issues/512',
  epicSlug: 'role-check-incremental-cache',
  epicTitle: 'Role Check Incremental Cache',
  readiness: 'ready',
  blockedBy: [],
  takenBy: [],
  recommended: false,
}

class UnreadableBoardError extends Error {
  constructor() {
    super('The board could not be read')
    this.name = 'UnreadableBoardError'
  }
}

function boardWith(ticket: TicketToBuild): ExecutionBoard {
  return {
    columns: [],
    ticketsToBuild: [ticket],
  }
}

function OpenedPage() {
  return <output aria-label="Opened page">{useLocation().pathname}</output>
}

function openTicket(
  ticket: Partial<TicketToBuild> = {},
  address = '/in-progress/queued/512',
): LocalFactoryClient {
  const client = clientWithRun({})
  vi.spyOn(client, 'getExecutionBoard').mockResolvedValue(boardWith({ ...TICKET, ...ticket }))
  render(
    <FactoryClientProvider client={client}>
      <MemoryRouter initialEntries={[address]}>
        <Routes>
          <Route path="/in-progress/queued/:issueNumber" element={<QueuedTicketPage />} />
          <Route path="*" element={<OpenedPage />} />
        </Routes>
      </MemoryRouter>
    </FactoryClientProvider>,
  )
  return client
}

describe('QueuedTicketPage', () => {
  it('shows the ticket, its epic and its issue before anybody started it', async () => {
    openTicket()

    expect(await screen.findByRole('heading', { name: TICKET.title })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Role Check Incremental Cache' })).toHaveAttribute(
      'href',
      '/epics/role-check-incremental-cache',
    )
    expect(screen.getByRole('link', { name: '#512 ↗' })).toHaveAttribute('href', TICKET.issueUrl)
  })

  it('shows the address of an epic without a title', async () => {
    openTicket({ epicTitle: undefined })

    expect(
      await screen.findByRole('link', { name: 'role-check-incremental-cache' }),
    ).toBeInTheDocument()
  })

  it('shows no epic for a ticket that belongs to none', async () => {
    openTicket({ epicSlug: undefined })

    expect(await screen.findByRole('heading', { name: TICKET.title })).toBeInTheDocument()
    expect(screen.queryByText('Epic')).not.toBeInTheDocument()
  })

  it('says which ticket has to be finished first', async () => {
    openTicket({
      readiness: 'blocked',
      blockedBy: [{ title: 'Hash the source files', issueNumber: 511 }],
    })

    const blocking = await screen.findByRole('link', { name: '#511 Hash the source files' })

    expect(blocking).toHaveAttribute('href', '/in-progress?issue=511')
    expect(blocking.parentElement).toHaveTextContent(
      '#511 Hash the source files has to be finished first.',
    )
    expect(screen.getByRole('button', { name: 'Implement this ticket' })).toBeInTheDocument()
  })

  it('lists all tickets that have to be finished first', async () => {
    openTicket({
      readiness: 'blocked',
      blockedBy: [
        { title: 'Hash the source files', issueNumber: 511 },
        { title: 'A deliverable without a ticket' },
      ],
    })

    const list = (await screen.findByText('These tickets have to be finished first:'))
      .nextElementSibling

    expect([...(list?.children ?? [])].map((item) => item.textContent)).toStrictEqual([
      '#511 Hash the source files',
      'A deliverable without a ticket',
    ])
  })

  it('shows who already works on it', async () => {
    openTicket({ readiness: 'taken', takenBy: ['octocat', 'PR #431'] })

    expect(
      await screen.findByText('This ticket is already taken by octocat and PR #431.'),
    ).toBeInTheDocument()
  })

  it('shows that the agents start after a click on Implement', async () => {
    const user = userEvent.setup()
    const client = openTicket()
    const startRun = vi.spyOn(client, 'startRun').mockResolvedValue({ notice: 'Assign it.' })

    await user.click(await screen.findByRole('button', { name: 'Implement this ticket' }))
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Implement' }))

    expect(await screen.findByText('The agents are starting')).toBeInTheDocument()
    expect(screen.getByText('Assign it.')).toBeInTheDocument()
    expect(startRun).toHaveBeenCalledWith(expect.objectContaining({ number: 512 }))
  })

  it('starts nothing after a click on Cancel', async () => {
    const user = userEvent.setup()
    openTicket()

    await user.click(await screen.findByRole('button', { name: 'Implement this ticket' }))
    await user.click(screen.getByRole('button', { name: 'Cancel' }))

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Implement this ticket' })).toBeInTheDocument()
  })

  it('moves to the run once the ticket has one', async () => {
    openTicket({}, '/in-progress/queued/511')

    expect(await screen.findByLabelText('Opened page')).toHaveTextContent('/in-progress/issue-511')
  })

  it('says that the ticket is not in the queue', async () => {
    openTicket({}, '/in-progress/queued/999')

    expect(await screen.findByText('Ticket not found')).toBeInTheDocument()
  })

  it('reads the ticket again after a click on Retry', async () => {
    const user = userEvent.setup()
    const client = clientWithRun({})
    vi.spyOn(client, 'getExecutionBoard')
      .mockRejectedValueOnce(new UnreadableBoardError())
      .mockResolvedValue(boardWith(TICKET))
    render(
      <FactoryClientProvider client={client}>
        <MemoryRouter initialEntries={['/in-progress/queued/512']}>
          <Routes>
            <Route path="/in-progress/queued/:issueNumber" element={<QueuedTicketPage />} />
          </Routes>
        </MemoryRouter>
      </FactoryClientProvider>,
    )

    await user.click(await screen.findByRole('button', { name: 'Retry' }))

    expect(await screen.findByRole('heading', { name: TICKET.title })).toBeInTheDocument()
  })
})
