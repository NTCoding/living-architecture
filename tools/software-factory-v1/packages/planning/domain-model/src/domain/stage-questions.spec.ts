import { describe, expect, it } from 'vitest'
import { Epic, PlanningQuestionNotFoundError, StageQuestions } from '../index'

function buildStageQuestions(): StageQuestions {
  return StageQuestions.fromSnapshot({
    epicSlug: 'software-factory-ux',
    stage: 'problem-definition',
    updatedAt: '2026-11-28T10:00:00.000Z',
    questions: [
      {
        id: 'q-who',
        question: 'Who has the problem?',
        why: 'It decides the scope.',
        options: [{ label: 'Maintainers', detail: 'People who own two repositories.' }],
      },
      {
        id: 'q-why',
        question: 'Why does it matter?',
        answer: 'It costs a day.',
        answeredAt: '2026-11-28T09:00:00.000Z',
      },
    ],
  })
}

function buildEpicWithQuestions(): Epic {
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
    questions: [buildStageQuestions().toSnapshot()],
  })
}

describe('StageQuestions', () => {
  it('answers a question and reports the question it changed', () => {
    const answered = buildStageQuestions().answer({
      questionId: 'q-who',
      answer: 'Maintainers.',
      nowIso: '2026-11-28T11:00:00.000Z',
    })

    expect(answered.question.answer).toBe('Maintainers.')
    expect(answered.questions.toSnapshot().questions[0]?.answer).toBe('Maintainers.')
    expect(answered.questions.toSnapshot().updatedAt).toBe('2026-11-28T11:00:00.000Z')
  })

  it('leaves the questions it came from unchanged', () => {
    const questions = buildStageQuestions()

    questions.answer({
      questionId: 'q-who',
      answer: 'Maintainers.',
      nowIso: '2026-11-28T11:00:00.000Z',
    })

    expect(questions.toSnapshot().questions[0]?.answer).toBeUndefined()
    expect(questions.toSnapshot().updatedAt).toBe('2026-11-28T10:00:00.000Z')
  })

  it('keeps the answered time and the unanswered count of the other questions', () => {
    const questions = buildStageQuestions()
    expect(questions.stage).toBe('problem-definition')
    expect(questions.unansweredCount()).toBe(1)

    const answered = questions.answer({
      questionId: 'q-who',
      answer: 'Maintainers.',
      nowIso: '2026-11-28T11:00:00.000Z',
    })

    expect(answered.questions.toSnapshot().questions[0]?.answeredAt).toBe(
      '2026-11-28T11:00:00.000Z',
    )
    expect(answered.questions.unansweredCount()).toBe(0)
  })

  it('clears an answer and keeps the question and its why', () => {
    const cleared = buildStageQuestions().clearAnswer({
      questionId: 'q-why',
      nowIso: '2026-11-28T12:00:00.000Z',
    })

    expect(cleared.question.answer).toBeUndefined()
    expect(cleared.question.answeredAt).toBeUndefined()
    expect(cleared.question.question).toBe('Why does it matter?')
    expect(cleared.questions.unansweredCount()).toBe(2)
  })

  it('keeps the options of a cleared question', () => {
    const cleared = buildStageQuestions()
      .answer({ questionId: 'q-who', answer: 'Both of us.', nowIso: '2026-11-28T11:00:00.000Z' })
      .questions.clearAnswer({ questionId: 'q-who', nowIso: '2026-11-28T12:00:00.000Z' })

    expect(cleared.question.options).toStrictEqual([
      { label: 'Maintainers', detail: 'People who own two repositories.' },
    ])
  })

  it('refuses a question id it does not hold', () => {
    const questions = buildStageQuestions()

    expect(() => questions.answer({ questionId: 'q-nope', answer: 'x', nowIso: 'z' })).toThrow(
      PlanningQuestionNotFoundError,
    )
    expect(() => questions.clearAnswer({ questionId: 'q-nope', nowIso: 'z' })).toThrow(
      PlanningQuestionNotFoundError,
    )
  })
})

describe('Epic aggregate questions', () => {
  it('answers a question and reports it', () => {
    const epic = buildEpicWithQuestions()

    const answered = epic.answerQuestion({
      questionId: 'q-who',
      answer: 'Maintainers.',
      nowIso: '2026-11-28T11:00:00.000Z',
    })

    expect(answered.answer).toBe('Maintainers.')
    expect(epic.toQuestionSnapshots()).toHaveLength(1)
  })

  it('keeps the answer on the stage it belongs to and stamps the epic', () => {
    const epic = buildEpicWithQuestions()

    epic.answerQuestion({
      questionId: 'q-who',
      answer: 'Maintainers.',
      nowIso: '2026-11-28T11:00:00.000Z',
    })

    expect(epic.toQuestionSnapshots()[0]?.questions[0]?.answer).toBe('Maintainers.')
    expect(epic.toSnapshot().updatedAt).toBe('2026-11-28T11:00:00.000Z')
  })

  it('clears an answer on the epic', () => {
    const epic = buildEpicWithQuestions()

    const cleared = epic.clearQuestionAnswer({
      questionId: 'q-why',
      nowIso: '2026-11-28T12:00:00.000Z',
    })

    expect(cleared.answer).toBeUndefined()
    expect(epic.toQuestionSnapshots()[0]?.updatedAt).toBe('2026-11-28T12:00:00.000Z')
    expect(epic.toSnapshot().updatedAt).toBe('2026-11-28T12:00:00.000Z')
  })

  it('leaves the other stages alone when a question is answered', () => {
    const epic = Epic.rehydrate({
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
      questions: [
        buildStageQuestions().toSnapshot(),
        {
          epicSlug: 'software-factory-ux',
          stage: 'prd-drafting',
          updatedAt: '2026-11-28T10:00:00.000Z',
          questions: [{ id: 'q-goal', question: 'What is the goal?' }],
        },
      ],
    })

    epic.answerQuestion({
      questionId: 'q-goal',
      answer: 'A workspace.',
      nowIso: '2026-11-28T11:00:00.000Z',
    })

    expect(epic.toQuestionSnapshots()[0]?.updatedAt).toBe('2026-11-28T10:00:00.000Z')
    expect(epic.toQuestionSnapshots()[1]?.questions[0]?.answer).toBe('A workspace.')
  })

  it('refuses a question that no stage holds', () => {
    const epic = buildEpicWithQuestions()

    expect(() => epic.answerQuestion({ questionId: 'q-nope', answer: 'x', nowIso: 'z' })).toThrow(
      PlanningQuestionNotFoundError,
    )
    expect(() => epic.clearQuestionAnswer({ questionId: 'q-nope', nowIso: 'z' })).toThrow(
      PlanningQuestionNotFoundError,
    )
  })
})
