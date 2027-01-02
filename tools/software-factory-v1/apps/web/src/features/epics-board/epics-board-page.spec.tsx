import type { AllEpicsCard } from '@software-factory/kanban-boards-published-language'
import { render, screen, waitFor } from '@testing-library/react'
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

function epicInProgress(currentStep: AllEpicsCard['currentStep']): AllEpicsCard {
  return {
    slug: 'extraction-workflows',
    code: 'EP-13',
    title: 'Extraction workflows',
    summary: 'Rebuild an extracted graph.',
    column: 'in-progress',
    stage: 'planning-complete',
    openThreadCount: 0,
    mergedTicketCount: 1,
    totalTicketCount: 6,
    activeRunCount: 1,
    needsAttention: false,
    currentStep,
    updatedAt: '2026-11-28T10:00:00.000Z',
  }
}

describe('EpicsBoardPage', () => {
  it('sorts the epics into the columns Planning, Backlog, In Progress', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/']} />)

    expect(await screen.findByText('01 · Planning')).toBeInTheDocument()
    expect(screen.getByText('02 · Backlog')).toBeInTheDocument()
    expect(screen.getByText('03 · In Progress')).toBeInTheDocument()
  })

  it('shows a card for an active epic', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/']} />)

    expect(await screen.findByText('Software Factory UX')).toBeInTheDocument()
  })

  it.each([
    { currentStep: 'plan', node: 'PLN' },
    { currentStep: 'implement', node: 'IMP' },
    { currentStep: 'github-checks', node: 'REV' },
    { currentStep: 'human-review', node: 'HUM' },
  ] as const)('marks $node as the current step of an epic at $currentStep', async (example) => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    vi.spyOn(client, 'getAllEpicsBoard').mockResolvedValue({
      planning: [],
      backlog: [],
      inProgress: [epicInProgress(example.currentStep)],
    })

    render(<FactoryApp client={client} initialEntries={['/']} />)

    expect(await screen.findByText(example.node)).toHaveAttribute('aria-current', 'step')
  })

  it('marks no current step when nobody works on a ticket of the epic', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    vi.spyOn(client, 'getAllEpicsBoard').mockResolvedValue({
      planning: [],
      backlog: [],
      inProgress: [epicInProgress(undefined)],
    })

    render(<FactoryApp client={client} initialEntries={['/']} />)
    await screen.findByText('SET')

    expect(document.querySelector('[aria-current="step"]')).toBeNull()
  })

  it('opens the new epic after the reader fills in the New Epic form', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/']} />)
    await screen.findByText('Software Factory UX')

    await user.click(screen.getByRole('button', { name: '+ New Epic' }))
    await user.type(screen.getByLabelText('Title'), 'Telemetry Inspector')
    await user.type(screen.getByLabelText('Summary'), 'Inspect SQLite spans.')
    await user.click(screen.getByRole('button', { name: 'Create Epic' }))

    expect(await screen.findByRole('heading', { name: 'Telemetry Inspector' })).toBeInTheDocument()
  })

  it('disables + New Epic when the factory is read-only', async () => {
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
      expect(screen.getByRole('button', { name: '+ New Epic' })).toBeDisabled()
    })
  })

  it('says the board failed to load when the factory does not answer', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    vi.spyOn(client, 'getAllEpicsBoard')
      .mockRejectedValueOnce(new TestLoadError('Epics offline'))
      .mockRejectedValueOnce(new TestLoadError('Epics offline'))

    render(<FactoryApp client={client} initialEntries={['/']} />)

    expect(await screen.findByText('All Epics board failed to load')).toBeInTheDocument()
  })

  it('shows the board when the reader presses Retry after a load error', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    const originalAllEpics = client.getAllEpicsBoard.bind(client)
    vi.spyOn(client, 'getAllEpicsBoard')
      .mockRejectedValueOnce(new TestLoadError('Epics offline'))
      .mockRejectedValueOnce(new TestLoadError('Epics offline'))
      .mockImplementation(originalAllEpics)

    render(<FactoryApp client={client} initialEntries={['/']} />)
    await screen.findByText('All Epics board failed to load')
    await user.click(screen.getByRole('button', { name: 'Retry' }))

    expect(await screen.findByText('Software Factory UX')).toBeInTheDocument()
  })

  it('shows the epics with a notice when Can’t connect to GitHub', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    const board = await client.getAllEpicsBoard()
    vi.spyOn(client, 'getAllEpicsBoard').mockResolvedValue({
      ...board,
      issueTrackerUnavailableReason: 'Issue tracker is unavailable: no network',
    })

    render(<FactoryApp client={client} initialEntries={['/']} />)

    expect(await screen.findByText('Software Factory UX')).toBeInTheDocument()
    expect(screen.getByText('Can’t connect to GitHub')).toBeInTheDocument()
    expect(screen.queryByText(/ merged$/)).not.toBeInTheDocument()
  })
})
