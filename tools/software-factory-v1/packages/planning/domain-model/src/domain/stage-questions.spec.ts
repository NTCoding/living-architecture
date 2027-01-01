import { describe, expect, it } from 'vitest'
import { PlanningQuestionNotFoundError, QuestionRoundSizeError, StageQuestions } from '../index'
import { PROBLEM_DEFINITION_QUESTIONS } from './__fixtures__/problem-definition-questions'

function buildStageQuestions(): StageQuestions {
  return StageQuestions.fromSnapshot(PROBLEM_DEFINITION_QUESTIONS)
}

const ANSWERS_TO_THE_WHOLE_ROUND = {
  answers: [
    { questionId: 'q-who', answer: 'Maintainers.' },
    { questionId: 'q-why', answer: 'It costs two days.' },
  ],
  nowIso: '2026-11-28T11:00:00.000Z',
} as const

const ANSWERS_WITH_AN_UNKNOWN_QUESTION = {
  answers: [
    { questionId: 'q-who', answer: 'Maintainers.' },
    { questionId: 'q-nope', answer: 'x' },
  ],
  nowIso: '2026-11-28T11:00:00.000Z',
} as const

describe('StageQuestions', () => {
  it('has the stage of the questions it was read from', () => {
    expect(buildStageQuestions().stage).toBe('problem-definition')
  })

  it('counts the questions that are still unanswered', () => {
    expect(buildStageQuestions().unansweredCount()).toBe(1)
  })
})

describe('StageQuestions.sendAnswers', () => {
  it('stores the answer to every question of the round', () => {
    const sent = buildStageQuestions().sendAnswers(ANSWERS_TO_THE_WHOLE_ROUND)

    expect(sent.toSnapshot().questions.map((question) => question.answer)).toStrictEqual([
      'Maintainers.',
      'It costs two days.',
    ])
  })

  it('stamps every answer with the moment the round was sent', () => {
    const sent = buildStageQuestions().sendAnswers(ANSWERS_TO_THE_WHOLE_ROUND)

    expect(sent.toSnapshot().questions.map((question) => question.answeredAt)).toStrictEqual([
      '2026-11-28T11:00:00.000Z',
      '2026-11-28T11:00:00.000Z',
    ])
    expect(sent.toSnapshot().updatedAt).toBe('2026-11-28T11:00:00.000Z')
  })

  it('leaves no question unanswered once the last open question is answered', () => {
    const sent = buildStageQuestions().sendAnswers({
      answers: [{ questionId: 'q-who', answer: 'Maintainers.' }],
      nowIso: '2026-11-28T11:00:00.000Z',
    })

    expect(sent.unansweredCount()).toBe(0)
  })

  it('throws PlanningQuestionNotFoundError for an answer to a question it does not have', () => {
    expect(() => buildStageQuestions().sendAnswers(ANSWERS_WITH_AN_UNKNOWN_QUESTION)).toThrow(
      PlanningQuestionNotFoundError,
    )
  })

  it('stores no answer when one of the answers is to a question it does not have', () => {
    const questions = buildStageQuestions()

    expect(() => questions.sendAnswers(ANSWERS_WITH_AN_UNKNOWN_QUESTION)).toThrow(
      PlanningQuestionNotFoundError,
    )

    expect(questions.unansweredCount()).toBe(1)
  })

  it('leaves the questions it was sent from unchanged', () => {
    const questions = buildStageQuestions()

    questions.sendAnswers({
      answers: [{ questionId: 'q-who', answer: 'Maintainers.' }],
      nowIso: '2026-11-28T11:00:00.000Z',
    })

    expect(questions.toSnapshot().questions[0]?.answer).toBeUndefined()
    expect(questions.toSnapshot().updatedAt).toBe('2026-11-28T10:00:00.000Z')
  })

  it('changes only the answer of a question and the time it was answered', () => {
    const sent = buildStageQuestions().sendAnswers({
      answers: [{ questionId: 'q-who', answer: 'Both of us.' }],
      nowIso: '2026-11-28T11:00:00.000Z',
    })

    expect(sent.toSnapshot().questions[0]).toStrictEqual({
      id: 'q-who',
      round: 1,
      question: 'Who has the problem?',
      why: 'It decides the scope.',
      answer: 'Both of us.',
      answeredAt: '2026-11-28T11:00:00.000Z',
    })
  })
})

function openingRound(idPrefix: string) {
  return [1, 2, 3, 4].map((position) => ({
    id: `${idPrefix}-${String(position)}`,
    round: 1,
    question: `Question ${String(position)}?`,
  }))
}

describe('StageQuestions.parsePublishedRound', () => {
  const OPENING_ROUND_WITH_A_FOLLOW_UP = [
    ...openingRound('q'),
    { id: 'q-follow-up', round: 2, question: 'And then?' },
  ]

  it('has the questions of an opening round of four and of a second round', () => {
    const published = StageQuestions.parsePublishedRound({
      epicSlug: 'software-factory-ux',
      stage: 'problem-definition',
      questions: OPENING_ROUND_WITH_A_FOLLOW_UP,
      nowIso: '2026-11-28T10:00:00.000Z',
    })

    expect(published.toSnapshot().questions).toHaveLength(5)
  })

  it('stamps the questions with the moment they were published', () => {
    const published = StageQuestions.parsePublishedRound({
      epicSlug: 'software-factory-ux',
      stage: 'problem-definition',
      questions: OPENING_ROUND_WITH_A_FOLLOW_UP,
      nowIso: '2026-11-28T10:00:00.000Z',
    })

    expect(published.toSnapshot().updatedAt).toBe('2026-11-28T10:00:00.000Z')
  })

  it('throws QuestionRoundSizeError for an opening round of three questions', () => {
    expect(() =>
      StageQuestions.parsePublishedRound({
        epicSlug: 'software-factory-ux',
        stage: 'problem-definition',
        questions: openingRound('q').slice(0, 3),
        nowIso: '2026-11-28T10:00:00.000Z',
      }),
    ).toThrow(QuestionRoundSizeError)
  })

  it('throws an error with the size of the round and the size it needs', () => {
    expect(() =>
      StageQuestions.parsePublishedRound({
        epicSlug: 'software-factory-ux',
        stage: 'problem-definition',
        questions: [...openingRound('q'), { id: 'q-extra', round: 1, question: 'Question 5?' }],
        nowIso: '2026-11-28T10:00:00.000Z',
      }),
    ).toThrow("A stage opens on 4 questions, and round 1 of 'problem-definition' holds 5.")
  })

  it('keeps the rounds that were asked before the published round', () => {
    const published = StageQuestions.parsePublishedRound({
      epicSlug: 'software-factory-ux',
      stage: 'problem-definition',
      questions: [{ id: 'q-follow-up', round: 2, question: 'And then?' }],
      alreadyAsked: StageQuestions.parsePublishedRound({
        epicSlug: 'software-factory-ux',
        stage: 'problem-definition',
        questions: openingRound('q'),
        nowIso: '2026-11-28T09:00:00.000Z',
      }),
      nowIso: '2026-11-28T10:00:00.000Z',
    })

    expect(published.toSnapshot().questions.map((question) => question.id)).toStrictEqual([
      'q-1',
      'q-2',
      'q-3',
      'q-4',
      'q-follow-up',
    ])
  })

  it('replaces an earlier version of the published round', () => {
    const published = StageQuestions.parsePublishedRound({
      epicSlug: 'software-factory-ux',
      stage: 'problem-definition',
      questions: [{ id: 'q-better-follow-up', round: 2, question: 'And after that?' }],
      alreadyAsked: StageQuestions.parsePublishedRound({
        epicSlug: 'software-factory-ux',
        stage: 'problem-definition',
        questions: OPENING_ROUND_WITH_A_FOLLOW_UP,
        nowIso: '2026-11-28T09:00:00.000Z',
      }),
      nowIso: '2026-11-28T10:00:00.000Z',
    })

    expect(published.toSnapshot().questions.map((question) => question.id)).toStrictEqual([
      'q-1',
      'q-2',
      'q-3',
      'q-4',
      'q-better-follow-up',
    ])
  })

  it('throws QuestionRoundSizeError for a second round of a stage that never asked an opening round', () => {
    expect(() =>
      StageQuestions.parsePublishedRound({
        epicSlug: 'software-factory-ux',
        stage: 'problem-definition',
        questions: [{ id: 'q-follow-up', round: 2, question: 'And then?' }],
        nowIso: '2026-11-28T10:00:00.000Z',
      }),
    ).toThrow(QuestionRoundSizeError)
  })
})
