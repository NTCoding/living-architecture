import type { KeyValueStorage } from '@software-factory/planning-use-cases'
import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { FactoryClient, FactoryRuntimeReport } from '../runtime/factory-client'
import { LocalFactoryClient } from '../runtime/local-factory-client'
import { FactoryApp } from './app'

function createMemoryStorage(): KeyValueStorage {
  const map = new Map<string, string>()
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value)
    },
    removeItem: (key) => {
      map.delete(key)
    },
  }
}

class TestNetworkError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'TestNetworkError'
  }
}

function withSubscription(
  inner: FactoryClient,
  subscribe: FactoryClient['subscribe'],
  overrides?: {
    readonly runtimeMode?: 'local' | 'bff'
    readonly runtimeReport?: FactoryRuntimeReport
  },
): FactoryClient {
  const runtimeReport = overrides?.runtimeReport
  return {
    runtimeMode: overrides?.runtimeMode ?? inner.runtimeMode,
    sourceLabel: inner.sourceLabel,
    getAllEpicsBoard: () => inner.getAllEpicsBoard(),
    getPlanningBoard: (g) => inner.getPlanningBoard(g),
    getExecutionBoard: (e) => inner.getExecutionBoard(e),
    listExecutionRuns: (e) => inner.listExecutionRuns(e),
    getShippedArchive: () => inner.getShippedArchive(),
    getInbox: () => inner.getInbox(),
    getEpicWorkspace: (s) => inner.getEpicWorkspace(s),
    readPlanningDocument: (s, d) => inner.readPlanningDocument(s, d),
    getMilestoneTickets: (i) => inner.getMilestoneTickets(i),
    getRunSpansAndTokens: (r) => inner.getRunSpansAndTokens(r),
    getRunToolCalls: (r) => inner.getRunToolCalls(r),
    getRunTranscripts: (r, a) => inner.getRunTranscripts(r, a),
    createEpic: (p) => inner.createEpic(p),
    writeDocument: (p) => inner.writeDocument(p),
    transitionEpicStage: (p) => inner.transitionEpicStage(p),
    createCommentThread: (p) => inner.createCommentThread(p),
    replyToCommentThread: (i) => inner.replyToCommentThread(i),
    resolveCommentThread: (i) => inner.resolveCommentThread(i),
    reopenCommentThread: (i) => inner.reopenCommentThread(i),
    markCommentThreadRead: (i) => inner.markCommentThreadRead(i),
    sendPlanningStageAnswers: (i) => inner.sendPlanningStageAnswers(i),
    acknowledgeAgentEdit: (i) => inner.acknowledgeAgentEdit(i),
    notifyAgent: (i) => inner.notifyAgent(i),
    ...(runtimeReport === undefined ? {} : { getRuntimeReport: async () => runtimeReport }),
    resetDemoData: () =>
      inner.resetDemoData === undefined ? Promise.resolve() : inner.resetDemoData(),
    subscribe,
  }
}

describe('FactoryApp', () => {
  beforeEach(() => {
    window.localStorage.clear()
  })

  it('says so when nothing lives at the address', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    render(<FactoryApp client={client} initialEntries={['/no-such-page']} />)

    expect(await screen.findByText('Page not found')).toBeDefined()
    expect(screen.getByLabelText('Primary work layers')).toBeDefined()
  })

  it('claims no numbers in the menu before the factory has answered', () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    vi.spyOn(client, 'getAllEpicsBoard').mockReturnValue(new Promise(() => undefined))

    const { container } = render(<FactoryApp client={client} initialEntries={['/planning']} />)

    const menu = within(container).getByLabelText('Primary work layers')
    expect(menu).toHaveTextContent('Epic Workspace')
    expect(menu).not.toHaveTextContent('NO EPICS')
    expect(menu).not.toHaveTextContent('0')
  })

  it('mounts the Design System workbench exposing modal open/close controls', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/__design-system']} />)

    expect(await screen.findByText('Living CAD Component Workbench')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Open Modal Primitive' }))
    await user.click(screen.getByRole('button', { name: 'Close modal' }))

    const [planningButton] = screen.getAllByRole('button', { name: /^Planning/ })
    expect(planningButton).toBeDefined()
  })

  it('navigates all shell routes from root', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/']} />)

    await user.click(screen.getByRole('button', { name: /^Planning/ }))
    expect(await screen.findByRole('heading', { name: 'Planning Board' })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /^In Progress/ }))
    expect(await screen.findByRole('heading', { name: 'In Progress' })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /^Shipped/ }))
    expect(await screen.findByRole('heading', { name: 'Shipped Epics' })).toBeInTheDocument()
  })

  it('subscribes to factory events on mount', async () => {
    const listener = vi.fn()
    const baseClient = new LocalFactoryClient({ storage: createMemoryStorage() })
    const subscribedClient = withSubscription(baseClient, (cb) => {
      listener('refresh')
      cb('refresh')
      return () => undefined
    })

    render(<FactoryApp client={subscribedClient} initialEntries={['/']} />)

    await waitFor(() => {
      expect(listener).toHaveBeenCalledWith('refresh')
    })
  })

  it('navigates between Inbox, Epic Workspace, All Epics via sidebar rail', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/']} />)

    await user.click(screen.getByRole('button', { name: /Inbox/ }))
    expect(await screen.findByRole('heading', { name: 'Items Waiting on You' })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /^Epic Workspace/ }))
    expect(
      await screen.findByRole('heading', { name: 'Extraction Workflows V1' }),
    ).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /^All Epics/ }))
    await user.click(screen.getByRole('button', { name: /RESET DEMO DATA/ }))
  })

  it('collapses the primary navigation rail when Toggle navigation rail is clicked', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/']} />)

    const [toggleButton] = screen.getAllByRole('button', { name: 'Toggle navigation rail' })
    await user.click(toggleButton ?? screen.getByRole('button', { name: 'Toggle navigation rail' }))

    expect(screen.queryByRole('complementary', { name: 'Primary work layers' })).toBeNull()
  })

  it('opens the most recently updated epic when no epic was opened yet', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/']} />)

    await user.click(await screen.findByRole('button', { name: /^Epic Workspace/ }))

    expect(
      await screen.findByRole('heading', { name: 'Extraction Workflows V1' }),
    ).toBeInTheDocument()
  })

  it('opens the epic it opened last when the rail is asked for the workspace', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/epics/eclair-filters']} />)
    expect(await screen.findByRole('heading', { name: 'Éclair Filters' })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /^All Epics/ }))
    await user.click(await screen.findByRole('button', { name: /^Epic Workspace/ }))

    expect(await screen.findByRole('heading', { name: 'Éclair Filters' })).toBeInTheDocument()
  })

  it('opens the most recently updated epic when the epic opened last left the board', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/epics/phase-11-metadata-extraction']} />)
    expect(
      await screen.findByRole('heading', { name: 'Phase 11 · Metadata Extraction' }),
    ).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /^All Epics/ }))
    await user.click(await screen.findByRole('button', { name: /^Epic Workspace/ }))

    expect(
      await screen.findByRole('heading', { name: 'Extraction Workflows V1' }),
    ).toBeInTheDocument()
  })

  it('disables the Epic Workspace rail item when the factory holds no epic', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    vi.spyOn(client, 'getAllEpicsBoard').mockResolvedValue({
      planning: [],
      backlog: [],
      inProgress: [],
    })

    render(<FactoryApp client={client} initialEntries={['/']} />)

    expect(await screen.findByText('NO EPICS')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Epic Workspace/ })).toBeNull()
  })

  it('reads a bookmark to an epic the factory does not hold as no epic, not a failure', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/epics/epic-that-left-the-board']} />)

    expect(await screen.findByRole('heading', { name: 'Epic not found' })).toBeInTheDocument()
    expect(screen.queryByText('Epic workspace failed to load')).toBeNull()
  })

  it('shows DEMO DATA pill without duplicate left-rail collapse button', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    render(<FactoryApp client={client} initialEntries={['/']} />)

    expect(await screen.findByText('DEMO DATA')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Collapse navigation rail' })).toBeNull()
  })

  it('renders SANDBOX pill toggling SERVER OFFLINE pill across connection events', async () => {
    const baseClient = new LocalFactoryClient({ storage: createMemoryStorage() })
    const listenerRef: { emit?: (eventName: string) => void } = {}
    const sandboxClient = withSubscription(
      baseClient,
      (cb) => {
        listenerRef.emit = cb
        return () => undefined
      },
      {
        runtimeMode: 'bff',
        runtimeReport: {
          environment: 'sandbox',
          agentMode: 'connected',
          agentLastSeenAt: null,
        },
      },
    )

    render(<FactoryApp client={sandboxClient} initialEntries={['/']} />)
    expect(await screen.findByText('SANDBOX')).toBeInTheDocument()
    act(() => {
      listenerRef.emit?.('connection-lost')
    })
    expect(await screen.findByText('SERVER OFFLINE')).toBeInTheDocument()
    act(() => {
      listenerRef.emit?.('connection-restored')
    })
    await waitFor(() => {
      expect(screen.queryByText('SERVER OFFLINE')).toBeNull()
    })
  })

  it('omits SANDBOX pill in online repository mode', async () => {
    const baseClient = new LocalFactoryClient({ storage: createMemoryStorage() })
    const repoClient = withSubscription(baseClient, () => () => undefined, {
      runtimeMode: 'bff',
      runtimeReport: {
        environment: 'repository',
        agentMode: 'connected',
        agentLastSeenAt: null,
      },
    })

    render(<FactoryApp client={repoClient} initialEntries={['/']} />)

    expect(await screen.findByText('Software Factory UX')).toBeInTheDocument()
    expect(screen.queryByText('SANDBOX')).toBeNull()
  })

  it('says the run started pi when the run attached its own agent', async () => {
    const client = withSubscription(
      new LocalFactoryClient({ storage: createMemoryStorage() }),
      () => () => undefined,
      {
        runtimeMode: 'bff',
        runtimeReport: {
          environment: 'repository',
          agentMode: 'pi',
          agentLastSeenAt: null,
        },
      },
    )

    render(<FactoryApp client={client} initialEntries={['/']} />)

    expect(await screen.findByText('AGENT: pi')).toBeInTheDocument()
  })

  it('says no agent has been seen when the run records none', async () => {
    const client = withSubscription(
      new LocalFactoryClient({ storage: createMemoryStorage() }),
      () => () => undefined,
      {
        runtimeMode: 'bff',
        runtimeReport: {
          environment: 'repository',
          agentMode: 'connected',
          agentLastSeenAt: null,
        },
      },
    )

    render(<FactoryApp client={client} initialEntries={['/']} />)

    expect(await screen.findByText('AGENT: not seen yet')).toBeInTheDocument()
  })

  it('says when the agent was last seen when the run records a look', async () => {
    const client = withSubscription(
      new LocalFactoryClient({ storage: createMemoryStorage() }),
      () => () => undefined,
      {
        runtimeMode: 'bff',
        runtimeReport: {
          environment: 'repository',
          agentMode: 'connected',
          agentLastSeenAt: '2026-12-05T23:14:07.000Z',
        },
      },
    )

    render(<FactoryApp client={client} initialEntries={['/']} />)

    expect(await screen.findByLabelText(/^AGENT: last seen \d{2}:\d{2}:\d{2}$/)).toBeInTheDocument()
  })

  it('says nothing about an agent when the page reads demo data', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/']} />)

    expect(await screen.findByText('DEMO DATA')).toBeInTheDocument()
    expect(screen.queryByText(/^AGENT:/)).toBeNull()
  })

  it('reads the boards no second time when the event stream first opens', async () => {
    const baseClient = new LocalFactoryClient({ storage: createMemoryStorage() })
    const listenerRef: { emit?: (eventName: string) => void } = {}
    const connectedClient = withSubscription(baseClient, (cb) => {
      listenerRef.emit = cb
      return () => undefined
    })
    vi.spyOn(connectedClient, 'getAllEpicsBoard')

    render(<FactoryApp client={connectedClient} initialEntries={['/']} />)
    expect(await screen.findByText('Software Factory UX')).toBeInTheDocument()
    const readsBeforeOpen = vi.mocked(connectedClient.getAllEpicsBoard).mock.calls.length

    act(() => {
      listenerRef.emit?.('connection-restored')
    })

    expect(connectedClient.getAllEpicsBoard).toHaveBeenCalledTimes(readsBeforeOpen)
  })

  it('reads the boards again when the event stream comes back after a drop', async () => {
    const baseClient = new LocalFactoryClient({ storage: createMemoryStorage() })
    const listenerRef: { emit?: (eventName: string) => void } = {}
    const reconnectedClient = withSubscription(baseClient, (cb) => {
      listenerRef.emit = cb
      return () => undefined
    })
    vi.spyOn(reconnectedClient, 'getAllEpicsBoard')

    render(<FactoryApp client={reconnectedClient} initialEntries={['/']} />)
    expect(await screen.findByText('Software Factory UX')).toBeInTheDocument()
    const readsBeforeDrop = vi.mocked(reconnectedClient.getAllEpicsBoard).mock.calls.length

    act(() => {
      listenerRef.emit?.('connection-lost')
    })
    act(() => {
      listenerRef.emit?.('connection-restored')
    })

    await waitFor(() => {
      expect(vi.mocked(reconnectedClient.getAllEpicsBoard).mock.calls.length).toBeGreaterThan(
        readsBeforeDrop,
      )
    })
  })

  it('marks SERVER OFFLINE when initial shell count load fails', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    vi.spyOn(client, 'getAllEpicsBoard').mockRejectedValue(new TestNetworkError('Network down'))

    render(<FactoryApp client={client} initialEntries={['/']} />)

    expect(await screen.findByText('SERVER OFFLINE')).toBeInTheDocument()
  })
})
