import type { KeyValueStorage } from '@software-factory/planning-use-cases'
import type { AllEpicsBoard } from '@software-factory/kanban-boards-published-language'
import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { useFactoryRuntime } from './factory-context'
import { LocalFactoryClient, resolveBrowserStorage } from './local-factory-client'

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

function OutsideRuntimeConsumer(): null {
  useFactoryRuntime()
  return null
}

describe('useFactoryRuntime', () => {
  it('throws outside FactoryClientProvider', () => {
    expect(() => render(<OutsideRuntimeConsumer />)).toThrow(
      'FactoryClientProvider is required around Living CAD views.',
    )
  })
})

describe('resolveBrowserStorage', () => {
  it('returns window storage implementation in jsdom', () => {
    expect(resolveBrowserStorage()).toBeDefined()
  })
})

describe('LocalFactoryClient', () => {
  it('creates an epic allowing document saves with matching revision', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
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
  })

  it('returns conflict status when writing with a stale expected revision', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    const created = await client.createEpic({
      title: 'Sandbox Verification',
      summary: 'Temporary epic to verify round trip.',
    })

    const staleWrite = await client.writeDocument({
      epicSlug: created.slug,
      docType: 'prd',
      markdown: '# Stale',
      expectedRevision: 'stale-rev',
    })

    expect(staleWrite.status).toBe('conflict')
  })

  it('returns planning board columns alongside execution board columns', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    const planningBoard = await client.getPlanningBoard('5-grouped')
    const execBoard = await client.getExecutionBoard()

    expect(planningBoard.columns).toHaveLength(5)
    expect(execBoard.columns).toHaveLength(4)
  })

  it('loads milestone tickets for a seeded epic workspace', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    const demoEpic = firstPlanningEpicOf(await client.getAllEpicsBoard())
    const workspace = await client.getEpicWorkspace(demoEpic.slug)

    const tickets = await client.getMilestoneTickets({
      epicSlug: workspace.epic.slug,
      deliveryMarkdown: '### M1: Core\n#### D1.1: #501 Core ticket',
      githubIssueNumbers: workspace.epic.githubIssueNumbers,
    })

    expect(tickets.epicSlug).toBe(demoEpic.slug)
  })

  it('persists comment thread lifecycle mutations through resolve then reopen', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    const demoEpic = firstPlanningEpicOf(await client.getAllEpicsBoard())
    const workspace = await client.getEpicWorkspace(demoEpic.slug)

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

    const refreshed = await client.getEpicWorkspace(workspace.epic.slug)
    expect(refreshed.threads.find((item) => item.id === thread.id)?.status).toBe('open')
  })

  it('transitions epic stage returning updated stage snapshot', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    const demoEpic = firstPlanningEpicOf(await client.getAllEpicsBoard())

    const transitioned = await client.transitionEpicStage({
      epicSlug: demoEpic.slug,
      action: 'set-stage',
      targetStage: 'architecture',
    })

    expect(transitioned.stage).toBe('architecture')
  })

  it('acknowledges seeded agent edit notices', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    const demoEpic = firstPlanningEpicOf(await client.getAllEpicsBoard())
    const workspace = await client.getEpicWorkspace(demoEpic.slug)
    const [firstEdit] = workspace.agentEdits

    await client.acknowledgeAgentEdit({
      epicSlug: workspace.epic.slug,
      noticeId: firstEdit?.id ?? 'E-01',
    })

    const refreshed = await client.getEpicWorkspace(workspace.epic.slug)
    expect(refreshed.agentEdits[0]?.acknowledged).toBe(true)
  })

  it('loads spans, tool calls, transcripts for seeded execution runs', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    const [firstRun] = await client.listExecutionRuns()
    const runId = firstRun?.runId ?? 'run-409'

    const spans = await client.getRunSpansAndTokens(runId)
    const calls = await client.getRunToolCalls(runId)
    const transcripts = await client.getRunTranscripts(runId)

    expect(spans?.runId).toBe(runId)
    expect(calls?.runId).toBe(runId)
    expect(transcripts?.runId).toBe(runId)
  })
})
