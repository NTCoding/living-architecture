import { DocumentRevisionConflictError } from '@software-factory/planning-domain-model'
import type { CommentThreadSnapshot } from '@software-factory/planning-published-language'
import {
  EpicRepository,
  EpicRevisionConflictError,
  ReplyToCommentThread,
  ResolveCommentThread,
} from '@software-factory/planning-use-cases'
import { describe, expect, it, vi } from 'vitest'
import {
  EPIC_SLUG,
  ISSUE_SEEDING_DELIVERY_WITH_ISSUES,
  loadWorkspace,
  openedIssues,
  runTheAgentAt,
  seedTaskCreationEpic,
  type SeededTaskCreationEpic,
} from './__fixtures__/task-creation-epic'
import { AgentAnswerIsOutdated } from './agent-answer'
import { seedEpic, seedEpicIn, WAITING_EPIC_SEED } from './agent-connect-fixtures'
import { gitHubCliOf } from './issue-tracker-cli'
import { pauseAfterFailure, runMockAgentOnce } from './mock-agent'
import { scriptedStageWriting } from './scripted-stage-writing'
import type { StageWriting } from './stage-writing'

const FIRST_PASS = '2026-12-03T10:00:00.000Z'
const SECOND_PASS = '2026-12-03T10:00:01.000Z'

async function afterTwoPasses(): Promise<SeededTaskCreationEpic> {
  const seeded = await seedTaskCreationEpic()
  await runTheAgentAt(seeded, FIRST_PASS)
  await runTheAgentAt(seeded, SECOND_PASS)
  return seeded
}

function openComment(docType: CommentThreadSnapshot['docType']): CommentThreadSnapshot {
  return {
    id: 'T-01',
    epicSlug: EPIC_SLUG,
    docType,
    anchor: { quote: 'M1', prefix: '', suffix: '', headingPath: 'M1: Foundation' },
    anchorState: 'attached',
    status: 'open',
    messages: [{ id: 'm-1', author: 'human', body: 'Say who reads it.', createdAt: FIRST_PASS }],
    createdAt: FIRST_PASS,
    updatedAt: FIRST_PASS,
  }
}

describe('runMockAgentOnce at task-creation', () => {
  it('opens the issue of one deliverable in each pass', async () => {
    const seeded = await seedTaskCreationEpic()

    const moves = [
      ...(await runTheAgentAt(seeded, FIRST_PASS)),
      ...(await runTheAgentAt(seeded, SECOND_PASS)),
    ]

    const first = seeded.highestCanonicalNumber + 1
    expect(moves).toStrictEqual([
      `opened issue #${String(first)} for D1.1 of ${EPIC_SLUG}`,
      `opened issue #${String(first + 1)} for D1.2 of ${EPIC_SLUG}`,
    ])
  })

  it('opens every issue in the milestone of the epic', async () => {
    const issues = openedIssues(await afterTwoPasses())

    expect(issues.map((issue) => [issue.title, issue.milestone?.title])).toStrictEqual([
      ['Build the store', EPIC_SLUG],
      ['Wire the adapter', EPIC_SLUG],
    ])
  })

  it('writes the number of each issue into the heading of its deliverable', async () => {
    const seeded = await afterTwoPasses()

    const { documents } = await loadWorkspace(seeded.storage)
    const deliveryPlan = documents.find((document) => document.docType === 'delivery')
    const first = seeded.highestCanonicalNumber + 1
    expect(deliveryPlan?.markdown).toContain(`#### D1.1: Build the store (#${String(first)})`)
    expect(deliveryPlan?.markdown).toContain(`#### D1.2: Wire the adapter (#${String(first + 1)})`)
  })

  it('completes the request about task-creation with the last issue', async () => {
    const seeded = await afterTwoPasses()

    expect((await loadWorkspace(seeded.storage)).agentRequests).toStrictEqual([])
  })

  it('opens no issue once every deliverable has one', async () => {
    const seeded = await seedTaskCreationEpic({
      deliveryMarkdown: ISSUE_SEEDING_DELIVERY_WITH_ISSUES,
    })

    await runTheAgentAt(seeded, FIRST_PASS)

    expect(openedIssues(seeded)).toStrictEqual([])
  })

  it('opens no issue while a comment on the delivery plan is open', async () => {
    const seeded = await seedTaskCreationEpic({ threads: [openComment('delivery')] })

    await runTheAgentAt(seeded, FIRST_PASS)

    expect(openedIssues(seeded)).toStrictEqual([])
  })

  it('opens no issue for an epic without a delivery plan', async () => {
    const seeded = await seedTaskCreationEpic({ withoutDeliveryDocument: true })

    expect(await runTheAgentAt(seeded, FIRST_PASS)).toStrictEqual([])
  })
})

describe('runMockAgentOnce for an epic with a comment', () => {
  function answeringAfter(whileWriting: () => Promise<unknown>): StageWriting {
    return {
      ...scriptedStageWriting(),
      commentReplies: async (prompt) => {
        await whileWriting()
        return {
          readUntil: /"readUntil":"([^"]+)"/u.exec(prompt)?.[1],
          reviewed: [],
          replies: [{ threadId: 'T-01', body: 'The maintainer.' }],
        }
      },
    }
  }

  const answering = answeringAfter(async () => undefined)

  async function commentedEpic(): Promise<SeededTaskCreationEpic> {
    return seedTaskCreationEpic({
      threads: [openComment('delivery')],
      agentRequests: [{ job: 'comment-raised', stage: 'task-creation' }],
    })
  }

  it('saves the reply of an agent that reads comments', async () => {
    const seeded = await commentedEpic()

    await runTheAgentAt(seeded, FIRST_PASS, answering)

    const { threads } = await loadWorkspace(seeded.storage)
    expect(threads[0]?.messages.at(-1)).toMatchObject({
      author: 'agent',
      body: 'The maintainer.',
    })
  })

  it('saves no reply when the person writes again while the agent is writing', async () => {
    const seeded = await commentedEpic()
    const interrupted = answeringAfter(() =>
      new ReplyToCommentThread(new EpicRepository(seeded.storage)).execute({
        epicSlug: EPIC_SLUG,
        threadId: 'T-01',
        body: 'I mean the other one.',
        author: 'human',
      }),
    )

    await expect(runTheAgentAt(seeded, FIRST_PASS, interrupted)).rejects.toThrow(
      AgentAnswerIsOutdated,
    )

    const { threads } = await loadWorkspace(seeded.storage)
    expect(threads[0]?.messages.at(-1)?.body).toBe('I mean the other one.')
  })

  it('drops the reply when the person resolves the comment while the agent is writing', async () => {
    const seeded = await commentedEpic()
    const interrupted = answeringAfter(() =>
      new ResolveCommentThread(new EpicRepository(seeded.storage)).execute({
        epicSlug: EPIC_SLUG,
        threadId: 'T-01',
      }),
    )

    expect(await runTheAgentAt(seeded, FIRST_PASS, interrupted)).toStrictEqual([
      `left the comments on ${EPIC_SLUG}, because nobody waits for a reply any more`,
    ])
  })

  it('keeps the request when the agent is the scripted stand-in', async () => {
    const seeded = await commentedEpic()

    await runTheAgentAt(seeded, FIRST_PASS)

    expect((await loadWorkspace(seeded.storage)).agentRequests).toStrictEqual([
      { job: 'comment-raised', stage: 'task-creation' },
    ])
  })
})

describe('runMockAgentOnce when one of two epics fails', () => {
  it('still finishes the other epic before it reports the failure', async () => {
    const seeded = await seedEpic({ questions: [], job: 'stage-moved' })
    await seedEpicIn(seeded.artifactsDirectory, WAITING_EPIC_SEED)
    const scripted = scriptedStageWriting()
    const openingQuestions = vi
      .fn<StageWriting['openingQuestions']>()
      .mockRejectedValueOnce(new RangeError('The assistant stopped.'))
      .mockImplementationOnce(async (briefing) => {
        await new Promise((resolve) => setTimeout(resolve, 20))
        return scripted.openingQuestions(briefing)
      })

    await expect(
      runMockAgentOnce({
        artifactsDirectory: seeded.artifactsDirectory,
        gitHub: gitHubCliOf(undefined),
        nowIso: FIRST_PASS,
        stageWriting: { ...scripted, openingQuestions },
      }),
    ).rejects.toThrow('The assistant stopped.')

    const records = await seeded.storage.listEpicRecords()
    expect(records.filter(({ questions }) => questions.length > 0)).toHaveLength(1)
  })
})

describe('pauseAfterFailure', () => {
  it.each([
    { error: new EpicRevisionConflictError('one', 'two') },
    { error: new DocumentRevisionConflictError('one', 'two') },
    { error: new AgentAnswerIsOutdated('The person wrote again.') },
  ])('tries again at once after $error.name', ({ error }) => {
    expect(pauseAfterFailure(error)).toBeLessThan(1000)
  })

  it('waits 30 seconds after any other failure', () => {
    expect(pauseAfterFailure(new RangeError('The assistant stopped.'))).toBe(30_000)
  })
})
