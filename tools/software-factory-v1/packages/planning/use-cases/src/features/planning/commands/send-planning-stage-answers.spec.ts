import {
  PlanningQuestionNotFoundError,
  PlanningStageQuestionsNotFoundError,
} from '@software-factory/planning-domain-model'
import { describe, expect, it } from 'vitest'
import {
  EpicRepository,
  EpicWorkspaceLoader,
  GetEpicWorkspace,
  InMemoryPlanningStorageClient,
  SendPlanningStageAnswers,
  WritePlanningDocument,
} from '../../../index'

const EPIC_SLUG = 'cross-repo-graph-linking'

function must<T>(value: T | null | undefined, label: string): T {
  if (value === undefined || value === null) {
    throw new RangeError(`Missing test value: ${label}`)
  }
  return value
}

function setupStack() {
  const storage = new InMemoryPlanningStorageClient()
  return {
    storage,
    epics: new EpicRepository(storage),
    workspaceLoader: new EpicWorkspaceLoader(storage),
  }
}

describe('SendPlanningStageAnswers', () => {
  it('saves every answer of the round in one write', async () => {
    const { storage, epics } = setupStack()

    const result = await new SendPlanningStageAnswers(epics).execute({
      epicSlug: EPIC_SLUG,
      stage: 'problem-definition',
      answers: [
        { questionId: 'q-what', answer: 'A flow crosses two repositories.' },
        { questionId: 'q-where', answer: 'At the boundary of the two repositories.' },
      ],
      nowIso: '2026-11-30T09:00:00.000Z',
    })

    expect(result.stageQuestions.questions.map((question) => question.answer)).toStrictEqual([
      'Maintainers who own a flow that starts in one repository and ends in another.',
      'A flow crosses two repositories.',
      'At the boundary of the two repositories.',
      undefined,
    ])
    const record = await storage.getEpicRecord(EPIC_SLUG)
    const stored = record?.questions[0]?.questions ?? []
    expect(
      stored.filter((question) => question.answeredAt === '2026-11-30T09:00:00.000Z'),
    ).toHaveLength(2)
  })

  it('tells the agent about the round in the same save as the answers', async () => {
    const { storage, epics } = setupStack()

    await new SendPlanningStageAnswers(epics).execute({
      epicSlug: EPIC_SLUG,
      stage: 'problem-definition',
      answers: [{ questionId: 'q-what', answer: 'A flow crosses two repositories.' }],
      nowIso: '2026-11-30T09:00:00.000Z',
    })

    const record = await storage.getEpicRecord(EPIC_SLUG)
    expect(record?.agentRequests).toStrictEqual([
      { job: 'answers-sent', stage: 'problem-definition' },
    ])
    expect(
      record?.questions[0]?.questions.filter(
        (question) => question.answeredAt === '2026-11-30T09:00:00.000Z',
      ),
    ).toHaveLength(1)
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

  it('refuses a question the stage does not ask', async () => {
    const { epics } = setupStack()

    await expect(
      new SendPlanningStageAnswers(epics).execute({
        epicSlug: EPIC_SLUG,
        stage: 'problem-definition',
        answers: [{ questionId: 'q-nope', answer: 'x' }],
      }),
    ).rejects.toBeInstanceOf(PlanningQuestionNotFoundError)
  })

  it('refuses a stage that asks no questions', async () => {
    const { epics } = setupStack()

    await expect(
      new SendPlanningStageAnswers(epics).execute({
        epicSlug: EPIC_SLUG,
        stage: 'prd',
        answers: [{ questionId: 'q-what', answer: 'x' }],
      }),
    ).rejects.toBeInstanceOf(PlanningStageQuestionsNotFoundError)
  })

  it('returns the questions of the epic workspace and counts the unanswered ones in the rail', async () => {
    const { workspaceLoader } = setupStack()

    const workspace = await new GetEpicWorkspace(workspaceLoader).execute({ epicSlug: EPIC_SLUG })

    expect(workspace.questions).toHaveLength(1)
    expect(workspace.questions[0]?.questions).toHaveLength(4)
    const row = workspace.stageRail.find((candidate) => candidate.stage === 'problem-definition')
    expect(row?.phase).toStrictEqual({
      status: 'preparing',
      preparation: 'questionnaire',
      waitingOn: 'you',
    })
  })

  it('drops the questions of the stage once its artefact exists and says the artefact is there', async () => {
    const { epics, workspaceLoader } = setupStack()
    const workspace = await new GetEpicWorkspace(workspaceLoader).execute({ epicSlug: EPIC_SLUG })
    const problemDefinition = must(
      workspace.documents.find((candidate) => candidate.docType === 'problem-definition'),
      'problem definition document',
    )

    await new WritePlanningDocument(epics).execute({
      epicSlug: EPIC_SLUG,
      docType: 'problem-definition',
      markdown: '# Problem Definition: Cross-Repo Graph Linking',
      expectedRevision: problemDefinition.revision,
      status: 'draft',
      nowIso: '2026-11-30T12:00:00.000Z',
    })

    const written = await new GetEpicWorkspace(workspaceLoader).execute({ epicSlug: EPIC_SLUG })
    const row = written.stageRail.find((candidate) => candidate.stage === 'problem-definition')
    expect(written.questions).toStrictEqual([])
    expect(row?.phase).toStrictEqual({ status: 'drafting' })
  })
})
