import type { AllEpicsBoard } from '@software-factory/kanban-boards-published-language'
import type { CommentThreadSnapshot } from '@software-factory/planning-published-language'
import { describe, expect, it } from 'vitest'
import { createMemoryStorage } from './__fixtures__/memory-storage'
import { LocalFactoryClient } from './local-factory-client'

class MissingDemoRecordError extends Error {
  constructor(record: string) {
    super(`The demo data holds no ${record}`)
    this.name = 'MissingDemoRecordError'
  }
}

function firstPlanningEpicOf(board: AllEpicsBoard): AllEpicsBoard['planning'][number] {
  const [epic] = board.planning
  if (epic === undefined) {
    throw new MissingDemoRecordError('epic to open')
  }
  return epic
}

async function firstRunIdOf(client: LocalFactoryClient): Promise<string> {
  const [run] = await client.listExecutionRuns()
  if (run === undefined) {
    throw new MissingDemoRecordError('execution run to read')
  }
  return run.runId
}

async function startThread(
  client: LocalFactoryClient,
  epicSlug: string,
): Promise<CommentThreadSnapshot> {
  return client.createCommentThread({
    epicSlug,
    docType: 'prd',
    anchor: { quote: 'CAD', prefix: '', suffix: '', headingPath: '## Intro' },
    body: 'Check token spacing',
  })
}

async function readThread(
  client: LocalFactoryClient,
  thread: CommentThreadSnapshot,
): Promise<CommentThreadSnapshot | undefined> {
  const workspace = await client.getEpicWorkspace(thread.epicSlug)
  return workspace.threads.find((item) => item.id === thread.id)
}

describe('LocalFactoryClient', () => {
  it('creates an epic under the title it is given', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    const created = await client.createEpic({
      title: 'Sandbox Verification',
      summary: 'Temporary epic to verify round trip.',
    })

    const workspace = await client.getEpicWorkspace(created.slug)
    expect(workspace.epic.title).toBe('Sandbox Verification')
  })

  it('saves a document written on the revision that was read last', async () => {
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

  it('returns a conflict when a document is written on a stale revision', async () => {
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

  it('returns five columns for the grouped planning board', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    const planningBoard = await client.getPlanningBoard('5-grouped')

    expect(planningBoard.columns).toHaveLength(5)
  })

  it('returns four columns for the execution board', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    const executionBoard = await client.getExecutionBoard()

    expect(executionBoard.columns).toHaveLength(4)
  })

  it('returns the milestone tickets of the epic it is asked for', async () => {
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

  it('stores a new comment thread as open', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    const demoEpic = firstPlanningEpicOf(await client.getAllEpicsBoard())

    const thread = await startThread(client, demoEpic.slug)

    const stored = await readThread(client, thread)
    expect(stored?.status).toBe('open')
  })

  it('stores a reply after the message it replies to', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    const demoEpic = firstPlanningEpicOf(await client.getAllEpicsBoard())
    const thread = await startThread(client, demoEpic.slug)

    await client.replyToCommentThread({
      epicSlug: demoEpic.slug,
      threadId: thread.id,
      body: 'Done',
    })

    const stored = await readThread(client, thread)
    expect(stored?.messages.map((message) => message.body)).toStrictEqual([
      'Check token spacing',
      'Done',
    ])
  })

  it('stores a comment thread as resolved once it is resolved', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    const demoEpic = firstPlanningEpicOf(await client.getAllEpicsBoard())
    const thread = await startThread(client, demoEpic.slug)

    await client.resolveCommentThread({ epicSlug: demoEpic.slug, threadId: thread.id })

    const stored = await readThread(client, thread)
    expect(stored?.status).toBe('resolved')
  })

  it('stores a resolved comment thread as open once it is reopened', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    const demoEpic = firstPlanningEpicOf(await client.getAllEpicsBoard())
    const thread = await startThread(client, demoEpic.slug)
    await client.resolveCommentThread({ epicSlug: demoEpic.slug, threadId: thread.id })

    await client.reopenCommentThread({ epicSlug: demoEpic.slug, threadId: thread.id })

    const stored = await readThread(client, thread)
    expect(stored?.status).toBe('open')
  })

  it('returns the epic at the stage it was moved to', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    const demoEpic = firstPlanningEpicOf(await client.getAllEpicsBoard())

    const transitioned = await client.transitionEpicStage({
      epicSlug: demoEpic.slug,
      action: 'set-stage',
      targetStage: 'architecture',
    })

    expect(transitioned.stage).toBe('architecture')
  })

  it('stores an agent edit notice as acknowledged once it is acknowledged', async () => {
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

  it('returns the spans of the run it is asked for', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    const runId = await firstRunIdOf(client)

    const spans = await client.getRunSpansAndTokens(runId)

    expect(spans?.runId).toBe(runId)
  })

  it('returns the tool calls of the run it is asked for', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    const runId = await firstRunIdOf(client)

    const calls = await client.getRunToolCalls(runId)

    expect(calls?.runId).toBe(runId)
  })

  it('returns the transcripts of the run it is asked for', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    const runId = await firstRunIdOf(client)

    const transcripts = await client.getRunTranscripts(runId)

    expect(transcripts?.runId).toBe(runId)
  })
})
