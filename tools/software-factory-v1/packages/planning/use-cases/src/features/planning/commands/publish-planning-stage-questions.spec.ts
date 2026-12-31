import { QuestionRoundSizeError } from '@software-factory/planning-domain-model'
import { describe, expect, it } from 'vitest'
import {
  EpicRepository,
  InMemoryPlanningStorageClient,
  PublishPlanningStageQuestions,
} from '../../../index'
import { createCanonicalPlanningFixtures } from '../data-access/planning/canonical-planning-fixtures'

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

describe('PublishPlanningStageQuestions', () => {
  it('publishes the four questions of an opening round', async () => {
    const epics = new EpicRepository(
      new InMemoryPlanningStorageClient(createCanonicalPlanningFixtures()),
    )

    const published = await new PublishPlanningStageQuestions(epics).execute({
      epicSlug: 'software-factory-ux',
      stage: 'prd',
      questions: PRD_OPENING_ROUND,
      nowIso: '2026-12-03T12:12:00.000Z',
    })

    expect(published.stageQuestions.questions.map((question) => question.id)).toStrictEqual([
      'scope-boundary',
      'scope-owner',
      'scope-change',
      'scope-proof',
    ])
  })

  it('stamps a round it publishes a second time with the current time when none is given', async () => {
    const epics = new EpicRepository(
      new InMemoryPlanningStorageClient(createCanonicalPlanningFixtures()),
    )
    await new PublishPlanningStageQuestions(epics).execute({
      epicSlug: 'software-factory-ux',
      stage: 'prd',
      questions: PRD_OPENING_ROUND,
      nowIso: '2020-01-01T00:00:00.000Z',
    })

    const republished = await new PublishPlanningStageQuestions(epics).execute({
      epicSlug: 'software-factory-ux',
      stage: 'prd',
      questions: PRD_OPENING_ROUND,
    })

    expect(Date.parse(republished.stageQuestions.updatedAt)).toBeGreaterThan(
      Date.parse('2020-01-01T00:00:00.000Z'),
    )
  })

  it('throws QuestionRoundSizeError for an opening round of three questions', async () => {
    const epics = new EpicRepository(
      new InMemoryPlanningStorageClient(createCanonicalPlanningFixtures()),
    )

    await expect(
      new PublishPlanningStageQuestions(epics).execute({
        epicSlug: 'software-factory-ux',
        stage: 'prd',
        questions: PRD_OPENING_ROUND.slice(0, 3),
      }),
    ).rejects.toThrow(QuestionRoundSizeError)
  })

  it('completes the request the questions answer in the same save', async () => {
    const epics = new EpicRepository(
      new InMemoryPlanningStorageClient(createCanonicalPlanningFixtures()),
    )
    const served = { job: 'stage-moved', stage: 'prd' } as const
    const epic = await epics.loadBySlug('software-factory-ux')
    epic.requestAgentWork(served)
    await epics.save(epic)

    const published = await new PublishPlanningStageQuestions(epics).execute({
      epicSlug: 'software-factory-ux',
      stage: 'prd',
      questions: PRD_OPENING_ROUND,
      servedRequest: served,
      nowIso: '2026-12-03T12:12:00.000Z',
    })

    expect(published.requestCompleted).toBe(true)
    expect(
      (await epics.loadBySlug('software-factory-ux')).toAgentRequestSnapshots(),
    ).not.toContainEqual(served)
  })

  it('reports that the epic did not wait on the request the questions answer', async () => {
    const epics = new EpicRepository(
      new InMemoryPlanningStorageClient({
        ...createCanonicalPlanningFixtures(),
        agentRequests: {},
      }),
    )

    const published = await new PublishPlanningStageQuestions(epics).execute({
      epicSlug: 'software-factory-ux',
      stage: 'prd',
      questions: PRD_OPENING_ROUND,
      servedRequest: { job: 'stage-moved', stage: 'prd' },
    })

    expect(published.requestCompleted).toBe(false)
  })
})
