import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { createMemoryStorage } from '../../runtime/__fixtures__/memory-storage'
import { LocalFactoryClient } from '../../runtime/local-factory-client'
import { subscribedFactoryClient } from '../../shell/__fixtures__/subscribed-factory-client'
import { FactoryApp } from '../../shell/app'

class TestLoadError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'TestLoadError'
  }
}

describe('EpicsBoardPage', () => {
  it('sorts the epics into the columns Planning, Backlog, In progress', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/']} />)

    await screen.findByText('Software Factory UX')
    expect(
      screen.getAllByRole('region').map((column) => column.getAttribute('aria-label')),
    ).toStrictEqual(['Planning', 'Backlog', 'In progress'])
  })

  it('shows a card for an active epic', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/']} />)

    expect(await screen.findByText('Software Factory UX')).toBeInTheDocument()
  })

  it('opens the new epic after the person fills in the form', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/']} />)
    await screen.findByText('Software Factory UX')

    await user.click(screen.getByRole('button', { name: 'New epic' }))
    await user.type(screen.getByLabelText('Title'), 'Telemetry Inspector')
    await user.type(screen.getByLabelText('Summary'), 'Inspect SQLite spans.')
    await user.click(screen.getByRole('button', { name: 'Create the epic' }))

    expect(await screen.findByRole('heading', { name: 'Telemetry Inspector' })).toBeInTheDocument()
  })

  it('asks for a title and a summary when one of them is missing', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    render(<FactoryApp client={client} initialEntries={['/']} />)

    await user.click(await screen.findByRole('button', { name: 'New epic' }))
    await user.click(screen.getByRole('button', { name: 'Create the epic' }))

    expect(screen.getByText('Write a title and a summary first.')).toBeVisible()
  })

  it('shows why the factory refused the new epic', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    vi.spyOn(client, 'createEpic').mockRejectedValue(new TestLoadError('This title is taken.'))
    render(<FactoryApp client={client} initialEntries={['/']} />)

    await user.click(await screen.findByRole('button', { name: 'New epic' }))
    await user.type(screen.getByLabelText('Title'), 'Telemetry Inspector')
    await user.type(screen.getByLabelText('Summary'), 'Inspect SQLite spans.')
    await user.click(screen.getByRole('button', { name: 'Create the epic' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The epic was not createdThis title is taken.',
    )
  })

  it('creates nothing when the person closes the form', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    render(<FactoryApp client={client} initialEntries={['/']} />)

    await user.click(await screen.findByRole('button', { name: 'New epic' }))
    await user.click(screen.getByRole('button', { name: 'Close' }))

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('opens the tickets of an epic that is in progress', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    render(<FactoryApp client={client} initialEntries={['/']} />)

    const column = await screen.findByRole('region', { name: 'In progress' })
    await user.click(within(column).getByRole('button', { name: /Extraction Workflows V1/ }))

    expect(await screen.findByRole('combobox', { name: 'Epic' })).toHaveDisplayValue(
      'Extraction Workflows V1',
    )
  })

  it('disables New epic when the factory is read-only', async () => {
    const client = subscribedFactoryClient(
      new LocalFactoryClient({ storage: createMemoryStorage() }),
      () => () => undefined,
      {
        runtimeMode: 'bff',
        runtimeReport: {
          environment: 'repository',
          readOnly: true,
          agentMode: 'connected',
          agentLastSeenAt: null,
        },
      },
    )

    render(<FactoryApp client={client} initialEntries={['/']} />)

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'New epic' })).toBeDisabled()
    })
  })

  it('says the board failed to load when the factory does not answer', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    vi.spyOn(client, 'getAllEpicsBoard')
      .mockRejectedValueOnce(new TestLoadError('Epics offline'))
      .mockRejectedValueOnce(new TestLoadError('Epics offline'))

    render(<FactoryApp client={client} initialEntries={['/']} />)

    expect(await screen.findByText('The epics did not load')).toBeInTheDocument()
  })

  it('shows the board when the person presses Try again after a load error', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    const originalAllEpics = client.getAllEpicsBoard.bind(client)
    vi.spyOn(client, 'getAllEpicsBoard')
      .mockRejectedValueOnce(new TestLoadError('Epics offline'))
      .mockRejectedValueOnce(new TestLoadError('Epics offline'))
      .mockImplementation(originalAllEpics)

    render(<FactoryApp client={client} initialEntries={['/']} />)
    await screen.findByText('The epics did not load')
    await user.click(screen.getByRole('button', { name: 'Try again' }))

    expect(await screen.findByText('Software Factory UX')).toBeInTheDocument()
  })

  it('shows the epics with a notice when GitHub does not answer', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    const board = await client.getAllEpicsBoard()
    vi.spyOn(client, 'getAllEpicsBoard').mockResolvedValue({
      ...board,
      issueTrackerUnavailableReason: 'Issue tracker is unavailable: no network',
    })

    render(<FactoryApp client={client} initialEntries={['/']} />)

    expect(await screen.findByText('Software Factory UX')).toBeInTheDocument()
    expect(screen.getByText('The factory can’t read GitHub')).toBeInTheDocument()
    expect(screen.queryByText(/ merged$/)).not.toBeInTheDocument()
  })

  it('opens the page of an epic that is ready to ship, because only that page can ship it', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    const board = await client.getAllEpicsBoard()
    vi.spyOn(client, 'getAllEpicsBoard').mockResolvedValue({
      ...board,
      inProgress: board.inProgress.map((epic) => ({
        ...epic,
        waitingTicketCount: 0,
        mergedTicketCount: epic.totalTicketCount,
      })),
    })
    render(<FactoryApp client={client} initialEntries={['/']} />)

    const column = await screen.findByRole('region', { name: 'In progress' })
    await user.click(within(column).getByRole('button', { name: /Extraction Workflows V1/ }))

    expect(await screen.findByRole('heading', { name: 'Extraction Workflows V1' })).toBeVisible()
  })

  it('shows that an epic waits for an agent when no agent is connected', async () => {
    const client = subscribedFactoryClient(
      new LocalFactoryClient({ storage: createMemoryStorage() }),
      () => () => undefined,
      {
        runtimeMode: 'bff',
        runtimeReport: {
          environment: 'repository',
          readOnly: false,
          agentMode: 'connected',
          agentLastSeenAt: null,
        },
      },
    )

    render(<FactoryApp client={client} initialEntries={['/']} />)

    expect(await screen.findByText('Waiting for an agent')).toBeVisible()
  })
})
