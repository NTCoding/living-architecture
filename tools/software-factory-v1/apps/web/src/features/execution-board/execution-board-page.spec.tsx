import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { createMemoryStorage } from '../../runtime/__fixtures__/memory-storage'
import { LocalFactoryClient } from '../../runtime/local-factory-client'
import { FactoryApp } from '../../shell/app'

class UnavailableRunsError extends Error {
  constructor() {
    super('The runs could not be read')
    this.name = 'UnavailableRunsError'
  }
}

describe('ExecutionBoardPage', () => {
  it('opens on a board with the columns Not started, Implementing, AI review, Your review', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/in-progress']} />)

    await screen.findByRole('region', { name: 'AI review' })
    expect(
      screen.getAllByRole('region').map((column) => column.getAttribute('aria-label')),
    ).toStrictEqual(
      expect.arrayContaining(['Not started', 'Implementing', 'AI review', 'Your review']),
    )
  })

  it('reads no telemetry of a run while the board is open', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    const spansSpy = vi.spyOn(client, 'getRunSpansAndTokens')
    const toolsSpy = vi.spyOn(client, 'getRunToolCalls')
    const transcriptsSpy = vi.spyOn(client, 'getRunTranscripts')

    render(<FactoryApp client={client} initialEntries={['/in-progress']} />)

    await screen.findByRole('region', { name: 'AI review' })
    expect([
      spansSpy.mock.calls.length,
      toolsSpy.mock.calls.length,
      transcriptsSpy.mock.calls.length,
    ]).toStrictEqual([0, 0, 0])
  })

  it('opens a ticket from the list', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    render(<FactoryApp client={client} initialEntries={['/in-progress']} />)
    await screen.findByRole('region', { name: 'AI review' })

    await user.click(screen.getByRole('button', { name: 'List' }))
    const started = screen.getByRole('region', { name: 'Tickets that you started' })
    await user.click(within(started).getByRole('button', { name: /#409/ }))

    expect(await screen.findByRole('list', { name: 'Steps of the ticket' })).toBeVisible()
    expect(
      within(screen.getByRole('main')).getByRole('link', { name: 'In progress' }),
    ).toHaveAttribute('href', '/in-progress')
  })

  it('keeps the tickets of the epic that the person chooses', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/in-progress']} />)
    await screen.findByRole('region', { name: 'AI review' })
    await user.selectOptions(screen.getByLabelText('Epic'), 'riviere-extraction-workflows-v1')

    expect(await screen.findByRole('button', { name: /#409/ })).toBeInTheDocument()
  })

  it('shows the board when the person presses Try again after a load error', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    const originalList = client.listExecutionRuns.bind(client)
    vi.spyOn(client, 'listExecutionRuns')
      .mockRejectedValueOnce(new UnavailableRunsError())
      .mockImplementation(originalList)

    render(<FactoryApp client={client} initialEntries={['/in-progress']} />)
    expect(await screen.findByText('The tickets did not load')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Try again' }))

    expect(await screen.findByRole('region', { name: 'AI review' })).toBeInTheDocument()
  })

  it('shows the started tickets with a notice when GitHub does not answer', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    const board = await client.getExecutionBoard()
    vi.spyOn(client, 'getExecutionBoard').mockResolvedValueOnce({
      ...board,
      ticketsToBuild: [],
      issueTrackerUnavailableReason: 'Issue tracker is unavailable: no network',
    })

    render(<FactoryApp client={client} initialEntries={['/in-progress']} />)

    expect(await screen.findByText('The factory can’t read GitHub')).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'AI review' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    await waitFor(() => {
      expect(screen.queryByText('The factory can’t read GitHub')).not.toBeInTheDocument()
    })
  })

  it.each([
    { address: '/in-progress', text: 'Tickets come here when the plan of an epic is complete.' },
    {
      address: '/in-progress?epic=eclair-filters',
      text: 'This epic has no open tickets. Choose “All epics” to see the tickets of other epics.',
    },
  ])('explains at $address why it shows no tickets', async ({ address, text }) => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    vi.spyOn(client, 'getExecutionBoard').mockResolvedValue({ ticketsToBuild: [], columns: [] })

    render(<FactoryApp client={client} initialEntries={[address]} />)

    expect(await screen.findByText(text)).toBeVisible()
  })

  it('shows the tickets of every epic again when the person chooses All epics', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    render(<FactoryApp client={client} initialEntries={['/in-progress?epic=eclair-filters']} />)
    await screen.findByText('No tickets')

    await user.selectOptions(screen.getByLabelText('Epic'), 'All epics')

    expect(await screen.findByRole('button', { name: /#409/ })).toBeVisible()
  })
})
