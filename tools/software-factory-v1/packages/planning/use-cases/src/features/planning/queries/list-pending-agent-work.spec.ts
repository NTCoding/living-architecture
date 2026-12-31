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

const NEW_EPIC = {
  title: 'Live Agent Loop',
  summary: 'Wait queue and skill loop.',
  nowIso: '2026-12-03T12:00:00.000Z',
} as const

const COMMENT_ON_THE_PRD = {
  epicSlug: 'software-factory-ux',
  docType: 'prd',
  anchor: { quote: 'collaborative review', prefix: '', suffix: '', headingPath: '1. Overview' },
  body: 'Clarify this.',
  nowIso: '2026-12-03T12:11:00.000Z',
} as const

const COMMENT_RAISED_ON_THE_PRD = {
  epicSlug: 'software-factory-ux',
  epicTitle: 'Software Factory UX',
  epicStage: 'prd',
  job: 'comment-raised',
  stage: 'prd',
} as const

function setupStack() {
  const storage = new InMemoryPlanningStorageClient(createCanonicalPlanningFixtures())
  const workspaceLoader = new EpicWorkspaceLoader(storage)
  return {
    epics: new EpicRepository(storage),
    workspaceLoader,
    listPendingAgentWork: new ListPendingAgentWork(new EpicListLoader(storage), workspaceLoader),
  }
}

describe('ListPendingAgentWork', () => {
  it('returns stage-moved work for a new epic', async () => {
    const { epics, listPendingAgentWork } = setupStack()
    const created = await new CreateEpic(epics).execute(NEW_EPIC)

    const pending = await listPendingAgentWork.execute({ epicSlug: created.epic.slug })

    expect(pending.items).toStrictEqual([
      {
        epicSlug: created.epic.slug,
        epicTitle: 'Live Agent Loop',
        epicStage: 'problem-definition',
        job: 'stage-moved',
        stage: 'problem-definition',
      },
    ])
  })

  it('returns stage-moved work for the stage an epic moved to', async () => {
    const { epics, listPendingAgentWork } = setupStack()
    const created = await new CreateEpic(epics).execute(NEW_EPIC)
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

    const pending = await listPendingAgentWork.execute({})

    expect(
      pending.items.some((item) => item.epicSlug === created.epic.slug && item.stage === 'prd'),
    ).toBe(true)
  })

  it('returns comment-raised work for a comment thread of a person', async () => {
    const { epics, listPendingAgentWork } = setupStack()
    await new CreateCommentThread(epics).execute(COMMENT_ON_THE_PRD)

    const pending = await listPendingAgentWork.execute({ epicSlug: 'software-factory-ux' })

    expect(pending.items).toStrictEqual([COMMENT_RAISED_ON_THE_PRD])
  })

  it('returns no work for a comment thread of the agent', async () => {
    const { epics, listPendingAgentWork } = setupStack()
    await new CreateCommentThread(epics).execute({ ...COMMENT_ON_THE_PRD, author: 'agent' })

    const pending = await listPendingAgentWork.execute({ epicSlug: 'software-factory-ux' })

    expect(pending.items).toStrictEqual([])
  })

  it('returns comment-raised work for a reply of a person', async () => {
    const { epics, listPendingAgentWork } = setupStack()
    const { thread } = await new CreateCommentThread(epics).execute(COMMENT_ON_THE_PRD)
    await new CompleteAgentRequest(epics).execute({
      epicSlug: 'software-factory-ux',
      job: 'comment-raised',
      stage: 'prd',
    })
    await new ReplyToCommentThread(epics).execute({
      epicSlug: 'software-factory-ux',
      threadId: thread.id,
      author: 'human',
      body: 'One more detail.',
    })

    const pending = await listPendingAgentWork.execute({ epicSlug: 'software-factory-ux' })

    expect(pending.items).toStrictEqual([COMMENT_RAISED_ON_THE_PRD])
  })

  it('returns no work for a reply of the agent', async () => {
    const { epics, listPendingAgentWork } = setupStack()
    const { thread } = await new CreateCommentThread(epics).execute({
      ...COMMENT_ON_THE_PRD,
      author: 'agent',
    })
    await new ReplyToCommentThread(epics).execute({
      epicSlug: 'software-factory-ux',
      threadId: thread.id,
      author: 'agent',
      body: 'Follow-up note.',
    })

    const pending = await listPendingAgentWork.execute({ epicSlug: 'software-factory-ux' })

    expect(pending.items).toStrictEqual([])
  })

  it('returns no work for an epic that does not exist', async () => {
    const { listPendingAgentWork } = setupStack()

    expect(await listPendingAgentWork.execute({ epicSlug: 'does-not-exist' })).toStrictEqual({
      items: [],
    })
  })

  it('rethrows the error of an epic workspace that fails to load', async () => {
    const { workspaceLoader, listPendingAgentWork } = setupStack()
    vi.spyOn(workspaceLoader, 'load').mockRejectedValueOnce(new DiskFailureError())

    await expect(listPendingAgentWork.execute({ epicSlug: 'software-factory-ux' })).rejects.toThrow(
      'disk failure',
    )
  })
})
