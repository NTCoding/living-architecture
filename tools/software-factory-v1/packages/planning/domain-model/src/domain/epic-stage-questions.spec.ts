import type { PlanningStageQuestions } from '@software-factory/planning-published-language'
import { describe, expect, it } from 'vitest'
import { Epic, PlanningQuestionNotFoundError, PlanningStageQuestionsNotFoundError } from '../index'
import { PROBLEM_DEFINITION_QUESTIONS } from './__fixtures__/problem-definition-questions'

const PRD_QUESTIONS: PlanningStageQuestions = {
  epicSlug: 'software-factory-ux',
  stage: 'prd',
  updatedAt: '2026-11-28T10:00:00.000Z',
  questions: [{ id: 'q-goal', round: 1, question: 'What is the goal?' }],
}

const DOGFOODING_QUESTIONS: PlanningStageQuestions = {
  epicSlug: 'software-factory-ux',
  stage: 'dogfooding',
  updatedAt: '2026-11-28T10:00:00.000Z',
  questions: [{ id: 'q-first-run', round: 1, question: 'What will you run first?' }],
}

const THE_ANSWER = {
  stage: 'problem-definition',
  answers: [{ questionId: 'q-who', answer: 'Maintainers.' }],
  nowIso: '2026-11-28T11:00:00.000Z',
} as const

function epicWithQuestions(...questions: readonly PlanningStageQuestions[]): Epic {
  return Epic.rehydrate({
    epic: {
      slug: 'software-factory-ux',
      code: 'EP-15',
      title: 'Software Factory UX',
      summary: 'Collaborative workspace.',
      stage: 'problem-definition',
      archiveState: 'active',
      githubIssueNumbers: [],
      updatedAt: '2026-11-28T10:00:00.000Z',
    },
    documents: [],
    threads: [],
    agentEdits: [],
    questions,
    agentRequests: [],
    loadedRevision: 'rev-1',
  })
}

describe('Epic.sendStageAnswers', () => {
  it('stores the answer on the question it belongs to', () => {
    const epic = epicWithQuestions(PROBLEM_DEFINITION_QUESTIONS)

    epic.sendStageAnswers(THE_ANSWER)

    expect(epic.toQuestionSnapshots()[0]?.questions[0]?.answer).toBe('Maintainers.')
  })

  it('returns the questions of the stage with the answer', () => {
    const epic = epicWithQuestions(PROBLEM_DEFINITION_QUESTIONS)

    const sent = epic.sendStageAnswers(THE_ANSWER)

    expect(sent.questions[0]?.answer).toBe('Maintainers.')
  })

  it('stamps the questions of the stage with the moment the answer was sent', () => {
    const epic = epicWithQuestions(PROBLEM_DEFINITION_QUESTIONS)

    epic.sendStageAnswers(THE_ANSWER)

    expect(epic.toQuestionSnapshots()[0]?.updatedAt).toBe('2026-11-28T11:00:00.000Z')
  })

  it('stamps the epic with the moment the answer was sent', () => {
    const epic = epicWithQuestions(PROBLEM_DEFINITION_QUESTIONS)

    epic.sendStageAnswers(THE_ANSWER)

    expect(epic.toSnapshot().updatedAt).toBe('2026-11-28T11:00:00.000Z')
  })

  it('answers the questions of the second of two stages', () => {
    const epic = epicWithQuestions(PROBLEM_DEFINITION_QUESTIONS, PRD_QUESTIONS)

    epic.sendStageAnswers({
      stage: 'prd',
      answers: [{ questionId: 'q-goal', answer: 'A workspace.' }],
      nowIso: '2026-11-28T11:00:00.000Z',
    })

    expect(epic.toQuestionSnapshots()[1]?.questions[0]?.answer).toBe('A workspace.')
  })

  it('leaves the questions of the other stages unchanged', () => {
    const epic = epicWithQuestions(PROBLEM_DEFINITION_QUESTIONS, PRD_QUESTIONS)

    epic.sendStageAnswers({
      stage: 'prd',
      answers: [{ questionId: 'q-goal', answer: 'A workspace.' }],
      nowIso: '2026-11-28T11:00:00.000Z',
    })

    expect(epic.toQuestionSnapshots()[0]).toStrictEqual(PROBLEM_DEFINITION_QUESTIONS)
  })

  it('throws PlanningQuestionNotFoundError for a question the stage does not ask', () => {
    const epic = epicWithQuestions(PROBLEM_DEFINITION_QUESTIONS)

    expect(() =>
      epic.sendStageAnswers({
        stage: 'problem-definition',
        answers: [{ questionId: 'q-nope', answer: 'x' }],
        nowIso: '2026-11-28T11:00:00.000Z',
      }),
    ).toThrow(PlanningQuestionNotFoundError)
  })

  it('throws PlanningStageQuestionsNotFoundError for a stage that asks no questions', () => {
    const epic = epicWithQuestions(PROBLEM_DEFINITION_QUESTIONS)

    expect(() =>
      epic.sendStageAnswers({
        stage: 'prd',
        answers: [{ questionId: 'q-who', answer: 'x' }],
        nowIso: '2026-11-28T11:00:00.000Z',
      }),
    ).toThrow(PlanningStageQuestionsNotFoundError)
  })
})

describe('Epic.retireQuestionsForDocument', () => {
  it('removes the questions of the stage that writes the document', () => {
    const epic = epicWithQuestions(PROBLEM_DEFINITION_QUESTIONS, DOGFOODING_QUESTIONS)

    epic.retireQuestionsForDocument('problem-definition')

    expect(epic.toQuestionSnapshots().map((questions) => questions.stage)).toStrictEqual([
      'dogfooding',
    ])
  })
})
