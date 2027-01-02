import {
  PlanningQuestionNotFoundError,
  PlanningStageQuestionsNotFoundError,
} from '@software-factory/planning-domain-model'
import { describe, expect, it, vi } from 'vitest'
import {
  EpicRepository,
  InMemoryPlanningStorageClient,
  SendPlanningStageAnswers,
} from '../../../index'

const EPIC_SLUG = 'cross-repo-graph-linking'

function setupStack() {
  const storage = new InMemoryPlanningStorageClient()
  return {
    storage,
    epics: new EpicRepository(storage),
  }
}

const TWO_ANSWERS = {
  epicSlug: EPIC_SLUG,
  stage: 'problem-definition',
  answers: [
    { questionId: 'q-what', answer: 'A flow crosses two repositories.' },
    { questionId: 'q-where', answer: 'At the boundary of the two repositories.' },
  ],
  nowIso: '2026-11-30T09:00:00.000Z',
} as const

describe('SendPlanningStageAnswers', () => {
  it('returns the questions of the stage with every answer of the round', async () => {
    const { epics } = setupStack()

    const result = await new SendPlanningStageAnswers(epics).execute(TWO_ANSWERS)

    expect(result.stageQuestions.questions.map((question) => question.answer)).toStrictEqual([
      'Maintainers who own a flow that starts in one repository and ends in another.',
      'A flow crosses two repositories.',
      'At the boundary of the two repositories.',
      undefined,
    ])
  })

  it('stores every answer of the round with the time it was sent', async () => {
    const { storage, epics } = setupStack()

    await new SendPlanningStageAnswers(epics).execute(TWO_ANSWERS)

    const record = await storage.getEpicRecord(EPIC_SLUG)
    const answeredThen = (record?.questions[0]?.questions ?? []).filter(
      (question) => question.answeredAt === '2026-11-30T09:00:00.000Z',
    )
    expect(answeredThen.map((question) => question.id)).toStrictEqual(['q-what', 'q-where'])
  })

  it('stores one answers-sent request for the agent', async () => {
    const { storage, epics } = setupStack()

    await new SendPlanningStageAnswers(epics).execute(TWO_ANSWERS)

    const record = await storage.getEpicRecord(EPIC_SLUG)
    expect(record?.agentRequests).toStrictEqual([
      { job: 'answers-sent', stage: 'problem-definition' },
    ])
  })

  it('writes the round to storage in one save', async () => {
    const { storage, epics } = setupStack()
    const save = vi.spyOn(storage, 'saveEpicRecord')

    await new SendPlanningStageAnswers(epics).execute(TWO_ANSWERS)

    expect(save).toHaveBeenCalledTimes(1)
  })

  it('stamps the round with the current time when no time is given', async () => {
    const { epics } = setupStack()

    const result = await new SendPlanningStageAnswers(epics).execute({
      epicSlug: EPIC_SLUG,
      stage: 'problem-definition',
      answers: [{ questionId: 'q-what', answer: 'A flow crosses two repositories.' }],
    })

    expect(result.stageQuestions.updatedAt).not.toBeUndefined()
  })

  it('throws PlanningQuestionNotFoundError for a question the stage does not ask', async () => {
    const { epics } = setupStack()

    await expect(
      new SendPlanningStageAnswers(epics).execute({
        epicSlug: EPIC_SLUG,
        stage: 'problem-definition',
        answers: [{ questionId: 'q-nope', answer: 'x' }],
      }),
    ).rejects.toBeInstanceOf(PlanningQuestionNotFoundError)
  })

  it('throws PlanningStageQuestionsNotFoundError for a stage that asks no questions', async () => {
    const { epics } = setupStack()

    await expect(
      new SendPlanningStageAnswers(epics).execute({
        epicSlug: EPIC_SLUG,
        stage: 'prd',
        answers: [{ questionId: 'q-what', answer: 'x' }],
      }),
    ).rejects.toBeInstanceOf(PlanningStageQuestionsNotFoundError)
  })
})
