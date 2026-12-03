import { describe, expect, it, vi } from 'vitest'
import { QuestionRoundSizeError } from '@software-factory/planning-domain-model'
import {
  CompleteAgentRequest,
  CreateCommentThread,
  CreateEpic,
  EpicListLoader,
  EpicRepository,
  EpicWorkspaceLoader,
  ListPendingAgentWork,
  PublishPlanningStageQuestions,
  ReplyToCommentThread,
  TransitionEpicStage,
  WritePlanningDocument,
} from '../../../index'
import { InMemoryPlanningStorageClient } from '../../../infra/external-clients/planning-storage/in-memory-planning-storage-client'
import { createCanonicalPlanningFixtures } from '../../../infra/external-clients/planning-storage/canonical-planning-fixtures'

const PRD_OPENING_ROUND = [
  {
    id: 'scope-boundary',
    round: 1,
    question: 'What is out of scope?',
    why: 'Defines release boundary.',
  },
  {
    id: 'scope-owner',
    round: 1,
    question: 'Who decides when the scope changes?',
    why: 'Names the person the release waits on.',
  },
  {
    id: 'scope-change',
    round: 1,
    question: 'What change would make you stop the release?',
    why: 'Sets the condition the PRD writes down.',
  },
  {
    id: 'scope-proof',
    round: 1,
    question: 'How would you see the release worked?',
    why: 'Gives the PRD its acceptance criteria.',
  },
] as const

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

describe('ListPendingAgentWork, PublishPlanningStageQuestions, and work triggers', () => {
  it('records stage-moved work when creating an epic and transitioning stages', async () => {
    const storage = new InMemoryPlanningStorageClient(createCanonicalPlanningFixtures())
    const epics = new EpicRepository(storage)
    const epicList = new EpicListLoader(storage)
    const workspaceLoader = new EpicWorkspaceLoader(storage)
    const pendingQuery = new ListPendingAgentWork(epicList, workspaceLoader)

    const created = await new CreateEpic(epics, epicList).execute({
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

    await new WritePlanningDocument(epics).execute({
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

  it('records comment-raised only for human authors', async () => {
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

  it('publishes stage questions through PublishPlanningStageQuestions', async () => {
    const storage = new InMemoryPlanningStorageClient(createCanonicalPlanningFixtures())
    const epics = new EpicRepository(storage)

    const published = await new PublishPlanningStageQuestions(epics).execute({
      epicSlug: 'software-factory-ux',
      stage: 'prd',
      questions: PRD_OPENING_ROUND,
      nowIso: '2026-12-03T12:12:00.000Z',
    })
    const republished = await new PublishPlanningStageQuestions(epics).execute({
      epicSlug: 'software-factory-ux',
      stage: 'prd',
      questions: PRD_OPENING_ROUND,
    })
    expect(published.stageQuestions.questions.map((question) => question.id)).toStrictEqual([
      'scope-boundary',
      'scope-owner',
      'scope-change',
      'scope-proof',
    ])
    expect(republished.stageQuestions.updatedAt.length).toBeGreaterThan(0)
  })

  it('refuses a round the stage cannot open on', async () => {
    const storage = new InMemoryPlanningStorageClient(createCanonicalPlanningFixtures())
    const epics = new EpicRepository(storage)

    await expect(
      new PublishPlanningStageQuestions(epics).execute({
        epicSlug: 'software-factory-ux',
        stage: 'prd',
        questions: PRD_OPENING_ROUND.slice(0, 3),
      }),
    ).rejects.toThrow(QuestionRoundSizeError)
  })

  it('returns empty items when filtering by a missing epic and rethrows unexpected loader errors', async () => {
    const storage = new InMemoryPlanningStorageClient(createCanonicalPlanningFixtures())
    const epicList = new EpicListLoader(storage)
    const workspaceLoader = new EpicWorkspaceLoader(storage)
    const pendingQuery = new ListPendingAgentWork(epicList, workspaceLoader)

    expect(await pendingQuery.execute({ epicSlug: 'does-not-exist' })).toStrictEqual({ items: [] })

    vi.spyOn(workspaceLoader, 'load').mockRejectedValueOnce(new DiskFailureError())
    await expect(pendingQuery.execute({ epicSlug: 'software-factory-ux' })).rejects.toThrow(
      'disk failure',
    )
  })
})
