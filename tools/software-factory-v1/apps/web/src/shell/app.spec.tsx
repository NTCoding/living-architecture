import type { KeyValueStorage } from '@software-factory/planning-use-cases'
import type { AllEpicsBoard } from '@software-factory/kanban-boards-published-language'
import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { FactoryClient, FactoryRuntimeReport } from '../runtime/factory-client'
import { useFactoryRuntime } from '../runtime/factory-context'
import { LocalFactoryClient, resolveBrowserStorage } from '../runtime/local-factory-client'
import { FactoryApp } from './app'

class MissingDemoEpicError extends Error {
  constructor() {
    super('The demo data holds no epic to open')
    this.name = 'MissingDemoEpicError'
  }
}

function firstPlanningEpicOf(board: AllEpicsBoard): AllEpicsBoard['planning'][number] {
  const [epic] = board.planning
  if (epic === undefined) {
    throw new MissingDemoEpicError()
  }
  return epic
}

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

function OutsideRuntimeConsumer(): null {
  useFactoryRuntime()
  return null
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

describe('software-factory web app shell and design system workbench', () => {
  beforeEach(() => {
    window.localStorage.clear()
  })

  it('mounts shell in local mode, renders design-system workbench, and navigates sidebar routes', async () => {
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

  it('supports inbox, workspace, toggle collapse, reset demo data, and subscription', async () => {
    const user = userEvent.setup()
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

    await user.click(screen.getByRole('button', { name: /Inbox/ }))
    expect(await screen.findByRole('heading', { name: 'Items Waiting on You' })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /^Epic Workspace/ }))
    expect(await screen.findByRole('heading', { name: 'Extraction Workflows V1' })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /^All Epics/ }))
    await user.click(screen.getByRole('button', { name: /RESET DEMO DATA/ }))
    const [toggleButton] = screen.getAllByRole('button', { name: 'Toggle navigation rail' })
    await user.click(toggleButton ?? screen.getByRole('button', { name: 'Toggle navigation rail' }))
    expect(screen.queryByRole('complementary', { name: 'Primary work layers' })).toBeNull()
  })

  it('opens the most recently updated epic when no epic was opened yet', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/']} />)

    await user.click(await screen.findByRole('button', { name: /^Epic Workspace/ }))

    expect(await screen.findByRole('heading', { name: 'Extraction Workflows V1' })).toBeInTheDocument()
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

    expect(await screen.findByRole('heading', { name: 'Extraction Workflows V1' })).toBeInTheDocument()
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

  it('shows SANDBOX and SERVER OFFLINE command bar pills and omits pill for online repository mode', async () => {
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

    const sandboxView = render(<FactoryApp client={sandboxClient} initialEntries={['/']} />)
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
    sandboxView.unmount()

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

    expect(
      await screen.findByLabelText(/^AGENT: last seen \d{2}:\d{2}:\d{2}$/),
    ).toBeInTheDocument()
  })

  it('says nothing about an agent when the page reads demo data', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/']} />)

    expect(await screen.findByText('DEMO DATA')).toBeInTheDocument()
    expect(screen.queryByText(/^AGENT:/)).toBeNull()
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

  it('exercises LocalFactoryClient creation, revision save/conflict, and missing runtime error', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    expect(() => render(<OutsideRuntimeConsumer />)).toThrow(
      'FactoryClientProvider is required around Living CAD views.',
    )
    expect(resolveBrowserStorage()).toBeDefined()

    const created = await client.createEpic({
      title: 'Sandbox Verification',
      summary: 'Temporary epic to verify round trip.',
    })
    const doc = await client.readPlanningDocument(created.slug, 'prd')
    const saved = await client.writeDocument({
      epicSlug: created.slug,
      docType: 'prd',
      markdown: '# Updated PRD',
      expectedRevision: doc.revision,
    })
    expect(saved.status).toBe('saved')

    const staleWrite = await client.writeDocument({
      epicSlug: created.slug,
      docType: 'prd',
      markdown: '# Stale',
      expectedRevision: 'stale-rev',
    })
    expect(staleWrite.status).toBe('conflict')
  })

  it('exercises planning threads, boards, milestone tickets, and telemetry on LocalFactoryClient', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    const planningBoard = await client.getPlanningBoard('5-grouped')
    const execBoard = await client.getExecutionBoard()
    const demoEpic = firstPlanningEpicOf(await client.getAllEpicsBoard())
    const workspace = await client.getEpicWorkspace(demoEpic.slug)
    const tickets = await client.getMilestoneTickets({
      epicSlug: workspace.epic.slug,
      deliveryMarkdown: '### M1: Core\n#### D1.1: #501 Core ticket',
      githubIssueNumbers: workspace.epic.githubIssueNumbers,
    })

    expect(planningBoard.columns).toHaveLength(5)
    expect(execBoard.columns).toHaveLength(4)
    expect(tickets.epicSlug).toBe(demoEpic.slug)

    const thread = await client.createCommentThread({
      epicSlug: workspace.epic.slug,
      docType: 'prd',
      anchor: { quote: 'CAD', prefix: '', suffix: '', headingPath: '## Intro' },
      body: 'Check token spacing',
    })
    await client.replyToCommentThread({
      epicSlug: workspace.epic.slug,
      threadId: thread.id,
      body: 'Done',
    })
    await client.resolveCommentThread({ epicSlug: workspace.epic.slug, threadId: thread.id })
    await client.reopenCommentThread({ epicSlug: workspace.epic.slug, threadId: thread.id })
    await client.transitionEpicStage({
      epicSlug: workspace.epic.slug,
      action: 'set-stage',
      targetStage: 'architecture',
    })
    const [firstEdit] = workspace.agentEdits
    const [firstRun] = await client.listExecutionRuns()
    await client.acknowledgeAgentEdit({
      epicSlug: workspace.epic.slug,
      noticeId: firstEdit?.id ?? 'E-01',
    })
    const runId = firstRun?.runId ?? 'run-409'
    const spans = await client.getRunSpansAndTokens(runId)
    await client.getRunToolCalls(runId)
    await client.getRunTranscripts(runId)

    expect(spans).not.toBeNull()
  })
})
