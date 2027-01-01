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
  it('opens on a board with the columns Queued, Implementing, AI Review, Human Review', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/in-progress']} />)

    await screen.findByRole('region', { name: 'AI Review' })
    expect(
      screen.getAllByRole('region').map((column) => column.getAttribute('aria-label')),
    ).toStrictEqual(expect.arrayContaining(['Queued', 'Implementing', 'AI Review', 'Human Review']))
  })

  it('names the epic of a run by its short code', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/in-progress']} />)

    const implementing = await screen.findByRole('region', { name: 'Implementing' })
    expect(within(implementing).getByText('#410 · EP-13')).toBeInTheDocument()
  })

  it('names the epic of a queued ticket by its short code', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/in-progress']} />)

    const queued = await screen.findByRole('region', { name: 'Queued' })
    const card = within(queued).getByRole('button', { name: /Hash the source files of a package/ })
    expect(within(card).getByText('EP-14')).toBeInTheDocument()
  })

  it('reads no telemetry of a run while the board is open', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    const spansSpy = vi.spyOn(client, 'getRunSpansAndTokens')
    const toolsSpy = vi.spyOn(client, 'getRunToolCalls')
    const transcriptsSpy = vi.spyOn(client, 'getRunTranscripts')

    render(<FactoryApp client={client} initialEntries={['/in-progress']} />)

    await screen.findByRole('region', { name: 'AI Review' })
    expect([
      spansSpy.mock.calls.length,
      toolsSpy.mock.calls.length,
      transcriptsSpy.mock.calls.length,
    ]).toStrictEqual([0, 0, 0])
  })

  it('shows each run as a row with no time scale in the LIST view', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/in-progress']} />)
    await screen.findByRole('region', { name: 'AI Review' })

    await user.click(screen.getByRole('button', { name: 'LIST' }))

    expect(await screen.findByTestId('list-run-409')).toBeInTheDocument()
    expect(screen.queryByTestId('time-scale-409')).toBeNull()
  })

  it('opens Run Details when the reader presses a row of the LIST view', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/in-progress']} />)
    await screen.findByRole('region', { name: 'AI Review' })

    await user.click(screen.getByRole('button', { name: 'LIST' }))
    await user.click(await screen.findByTestId('list-run-409'))

    expect(await screen.findByTestId('run-details-409')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Back to In Progress/i })).toBeInTheDocument()
  })

  it('keeps the runs of the epic the reader filters by', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/in-progress']} />)
    await screen.findByRole('region', { name: 'AI Review' })
    await user.selectOptions(
      screen.getByLabelText('Filter by epic'),
      'riviere-extraction-workflows-v1',
    )

    expect(await screen.findByRole('button', { name: /#409/ })).toBeInTheDocument()
  })

  it('shows the board when the reader presses Retry after a load error', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    const originalList = client.listExecutionRuns.bind(client)
    vi.spyOn(client, 'listExecutionRuns')
      .mockRejectedValueOnce(new UnavailableRunsError())
      .mockImplementation(originalList)

    render(<FactoryApp client={client} initialEntries={['/in-progress']} />)
    expect(await screen.findByText('In Progress failed to load')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Retry' }))

    expect(await screen.findByRole('region', { name: 'AI Review' })).toBeInTheDocument()
  })

  it('shows the runs with a notice when GitHub gives no answer', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    const board = await client.getExecutionBoard()
    vi.spyOn(client, 'getExecutionBoard').mockResolvedValueOnce({
      ...board,
      ticketsToBuild: [],
      issueTrackerUnavailableReason: 'Issue tracker is unavailable: no network',
    })

    render(<FactoryApp client={client} initialEntries={['/in-progress']} />)

    expect(await screen.findByText('GitHub gives no answer')).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'AI Review' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Retry' }))
    await waitFor(() => {
      expect(screen.queryByText('GitHub gives no answer')).not.toBeInTheDocument()
    })
  })
})
