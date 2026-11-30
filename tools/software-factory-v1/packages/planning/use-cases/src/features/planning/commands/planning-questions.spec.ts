import { PlanningQuestionNotFoundError } from '@software-factory/planning-domain-model'
import { describe, expect, it } from 'vitest'
import {
  AnswerPlanningQuestion,
  ClearPlanningQuestionAnswer,
  GetEpicWorkspace,
  InMemoryPlanningStorageClient,
  EpicRepository,
  EpicWorkspaceLoader,
} from '../../../index'

const EPIC_SLUG = 'cross-repo-graph-linking'

function setupStack() {
  const storage = new InMemoryPlanningStorageClient()
  return {
    storage,
    epics: new EpicRepository(storage),
    workspaceLoader: new EpicWorkspaceLoader(storage),
  }
}

describe('planning question commands', () => {
  it('answers a question and writes the answer into the epic record', async () => {
    const { storage, epics } = setupStack()

    const result = await new AnswerPlanningQuestion(epics).execute({
      epicSlug: EPIC_SLUG,
      questionId: 'q-what',
      answer: 'A flow crosses two repositories.',
      nowIso: '2026-11-30T09:00:00.000Z',
    })

    expect(result.question.answer).toBe('A flow crosses two repositories.')
    const record = await storage.getEpicRecord(EPIC_SLUG)
    const stored = record?.questions[0]?.questions.find((question) => question.id === 'q-what')
    expect(stored?.answeredAt).toBe('2026-11-30T09:00:00.000Z')
  })

  it('clears an answer again', async () => {
    const { epics } = setupStack()

    const result = await new ClearPlanningQuestionAnswer(epics).execute({
      epicSlug: EPIC_SLUG,
      questionId: 'q-who',
    })

    expect(result.question.answer).toBeUndefined()
  })

  it('refuses an unknown question', async () => {
    const { epics } = setupStack()

    await expect(
      new AnswerPlanningQuestion(epics).execute({
        epicSlug: EPIC_SLUG,
        questionId: 'q-nope',
        answer: 'x',
      }),
    ).rejects.toBeInstanceOf(PlanningQuestionNotFoundError)
  })

  it('returns the questions of the epic workspace and counts the unanswered ones in the rail', async () => {
    const { workspaceLoader } = setupStack()

    const workspace = await new GetEpicWorkspace(workspaceLoader).execute({ epicSlug: EPIC_SLUG })

    expect(workspace.questions).toHaveLength(1)
    expect(workspace.questions[0]?.questions).toHaveLength(4)
    const row = workspace.stageRail.find((candidate) => candidate.stage === 'problem-definition')
    expect(row?.waiting.status).toBe('answers')
  })
})
