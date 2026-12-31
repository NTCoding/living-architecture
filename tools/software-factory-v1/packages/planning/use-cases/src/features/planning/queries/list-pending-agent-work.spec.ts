import { describe, expect, it, vi } from 'vitest'
import {
  CompleteAgentRequest,
  CreateCommentThread,
  CreateEpic,
  EpicListLoader,
  EpicRepository,
  EpicWorkspaceLoader,
  ListPendingAgentWork,
  ReplyToCommentThread,
  TransitionEpicStage,
  WritePlanningDocument,
} from '../../../index'
import { createCanonicalPlanningFixtures } from '../data-access/planning/canonical-planning-fixtures'
import { InMemoryPlanningStorageClient } from '../data-access/planning/in-memory-planning-storage-client'

class DiskFailureError extends Error {
  constructor() {
    super('disk failure')
    this.name = 'DiskFailureError'
  }
}

function requireFirstDocumentRevision(documents: readonly { readonly revision: string }[]): string {
  const first = documents[0]
  if (first === undefined) {
    throw new DiskFailureError()
  }
  return first.revision
}

describe('ListPendingAgentWork', () => {
  it('returns stage-moved work right after creating an epic', async () => {
    const storage = new InMemoryPlanningStorageClient(createCanonicalPlanningFixtures())
    const epics = new EpicRepository(storage)
    const epicList = new EpicListLoader(storage)
    const workspaceLoader = new EpicWorkspaceLoader(storage)
    const pendingQuery = new ListPendingAgentWork(epicList, workspaceLoader)

    const created = await new CreateEpic(epics).execute({
      title: 'Live Agent Loop',
      summary: 'Wait queue and skill loop.',
      nowIso: '2026-12-03T12:00:00.000Z',
    })

    const initialWork = await pendingQuery.execute({ epicSlug: created.epic.slug })
    expect(initialWork.items).toStrictEqual([
      {
        epicSlug: created.epic.slug,
        epicTitle: 'Live Agent Loop',
        epicStage: 'problem-definition',
        job: 'stage-moved',
        stage: 'problem-definition',
      },
    ])
  })

  it('queues stage-moved work for the target stage after transitioning', async () => {
    const storage = new InMemoryPlanningStorageClient(createCanonicalPlanningFixtures())
    const epics = new EpicRepository(storage)
    const epicList = new EpicListLoader(storage)
    const workspaceLoader = new EpicWorkspaceLoader(storage)
    const pendingQuery = new ListPendingAgentWork(epicList, workspaceLoader)

    const created = await new CreateEpic(epics).execute({
      title: 'Live Agent Loop',
      summary: 'Wait queue and skill loop.',
      nowIso: '2026-12-03T12:00:00.000Z',
    })
    const drafted = await new WritePlanningDocument(epics).execute({
      epicSlug: created.epic.slug,
      docType: 'problem-definition',
      markdown: '# Live Agent Loop\n\n## Summary\n\nReady.',
      expectedRevision: requireFirstDocumentRevision(created.documents),
      status: 'draft',
      nowIso: '2026-12-03T12:01:00.000Z',
    })
    await new TransitionEpicStage(epics).execute({
      epicSlug: created.epic.slug,
      action: 'approve-draft',
      readRevision: drafted.document.revision,
      nowIso: '2026-12-03T12:02:00.000Z',
    })
    await new TransitionEpicStage(epics).execute({
      epicSlug: created.epic.slug,
      action: 'set-stage',
      targetStage: 'prd',
      nowIso: '2026-12-03T12:03:00.000Z',
    })

    const allWork = await pendingQuery.execute({})
    expect(
      allWork.items.some((item) => item.epicSlug === created.epic.slug && item.stage === 'prd'),
    ).toBe(true)
  })

  it('records comment-raised only for human-authored threads or replies', async () => {
    const storage = new InMemoryPlanningStorageClient(createCanonicalPlanningFixtures())
    const epics = new EpicRepository(storage)
    const epicList = new EpicListLoader(storage)
    const workspaceLoader = new EpicWorkspaceLoader(storage)
    const pendingQuery = new ListPendingAgentWork(epicList, workspaceLoader)

    const { thread: agentThread } = await new CreateCommentThread(epics).execute({
      epicSlug: 'software-factory-ux',
      docType: 'prd',
      author: 'agent',
      anchor: {
        quote: 'The Software Factory unifies human direction',
        prefix: '',
        suffix: '',
        headingPath: '1. Overview',
      },
      body: 'Agent observation.',
      nowIso: '2026-12-03T12:10:00.000Z',
    })
    expect((await pendingQuery.execute({ epicSlug: 'software-factory-ux' })).items).toStrictEqual(
      [],
    )

    const { thread: humanThread } = await new CreateCommentThread(epics).execute({
      epicSlug: 'software-factory-ux',
      docType: 'prd',
      anchor: {
        quote: 'collaborative review',
        prefix: '',
        suffix: '',
        headingPath: '1. Overview',
      },
      body: 'Clarify this.',
      nowIso: '2026-12-03T12:11:00.000Z',
    })
    expect((await pendingQuery.execute({ epicSlug: 'software-factory-ux' })).items).toStrictEqual([
      {
        epicSlug: 'software-factory-ux',
        epicTitle: 'Software Factory UX',
        epicStage: 'prd',
        job: 'comment-raised',
        stage: 'prd',
      },
    ])

    await new CompleteAgentRequest(epics).execute({
      epicSlug: 'software-factory-ux',
      job: 'comment-raised',
      stage: 'prd',
    })
    await new ReplyToCommentThread(epics).execute({
      epicSlug: 'software-factory-ux',
      threadId: agentThread.id,
      author: 'agent',
      body: 'Follow-up note.',
    })
    expect((await pendingQuery.execute({ epicSlug: 'software-factory-ux' })).items).toStrictEqual(
      [],
    )

    await new ReplyToCommentThread(epics).execute({
      epicSlug: 'software-factory-ux',
      threadId: humanThread.id,
      author: 'human',
      body: 'One more detail.',
    })
    expect((await pendingQuery.execute({ epicSlug: 'software-factory-ux' })).items).toHaveLength(1)
  })

  it('returns empty items when filtering by a missing epic slug', async () => {
    const storage = new InMemoryPlanningStorageClient(createCanonicalPlanningFixtures())
    const pendingQuery = new ListPendingAgentWork(
      new EpicListLoader(storage),
      new EpicWorkspaceLoader(storage),
    )

    expect(await pendingQuery.execute({ epicSlug: 'does-not-exist' })).toStrictEqual({ items: [] })
  })

  it('rethrows unexpected workspace loader errors', async () => {
    const storage = new InMemoryPlanningStorageClient(createCanonicalPlanningFixtures())
    const epicList = new EpicListLoader(storage)
    const workspaceLoader = new EpicWorkspaceLoader(storage)
    const pendingQuery = new ListPendingAgentWork(epicList, workspaceLoader)
    vi.spyOn(workspaceLoader, 'load').mockRejectedValueOnce(new DiskFailureError())

    await expect(pendingQuery.execute({ epicSlug: 'software-factory-ux' })).rejects.toThrow(
      'disk failure',
    )
  })
})
