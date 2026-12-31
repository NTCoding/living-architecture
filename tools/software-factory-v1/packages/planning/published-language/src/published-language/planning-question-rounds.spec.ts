import { describe, expect, it } from 'vitest'
import { PlanningQuestionRounds } from './planning-question-rounds'
import type { AgentFirstAttempt, PlanningStageQuestions } from './planning-questions'

function questionsFile(
  questions: PlanningStageQuestions['questions'],
  firstAttempt: AgentFirstAttempt | undefined = undefined,
): PlanningStageQuestions {
  return {
    epicSlug: 'epic-a',
    stage: 'problem-definition',
    updatedAt: '2026-11-30T10:00:00.000Z',
    firstAttempt,
    questions,
  }
}

const OPENING_ROUND_QUESTIONS: PlanningStageQuestions['questions'] = [
  { id: 'q-who', round: 1, question: 'Who has the problem?' },
  { id: 'q-what', round: 1, question: 'What is the problem?' },
]

const SENT_OPENING_ROUND: PlanningStageQuestions['questions'] = [
  {
    id: 'q-who',
    round: 1,
    question: 'Who has the problem?',
    answer: 'A maintainer.',
    answeredAt: '2026-11-30T09:00:00.000Z',
  },
  {
    id: 'q-what',
    round: 1,
    question: 'What is the problem?',
    answer: 'Nobody can see the flow.',
    answeredAt: '2026-11-30T09:00:00.000Z',
  },
]

const FOLLOW_UP_QUESTION = { id: 'q-when', round: 2, question: 'When does it happen?' } as const

const WITH_A_FOLLOW_UP_QUESTION: PlanningStageQuestions['questions'] = [
  ...SENT_OPENING_ROUND,
  FOLLOW_UP_QUESTION,
]

const WITH_AN_ANSWERED_FOLLOW_UP: PlanningStageQuestions['questions'] = [
  ...SENT_OPENING_ROUND,
  {
    ...FOLLOW_UP_QUESTION,
    answer: 'Every morning.',
    answeredAt: '2026-11-30T10:00:00.000Z',
  },
]

const ROUND_WITH_A_TIME_BUT_NO_ANSWER: PlanningStageQuestions['questions'] = [
  {
    id: 'q-who',
    round: 1,
    question: 'Who has the problem?',
    answeredAt: '2026-11-30T09:00:00.000Z',
  },
]

describe('PlanningQuestionRounds', () => {
  const FIRST_ATTEMPT: AgentFirstAttempt = {
    title: 'Three options I would try, from “Nobody can see the flow”',
    lines: [
      'Show it where the person already looks.',
      'Say it once, when it changes.',
      'Take the state away.',
    ],
  }

  it('shows the first attempt on the opening round', () => {
    const rounds = PlanningQuestionRounds.fromStageQuestions(
      questionsFile(OPENING_ROUND_QUESTIONS, FIRST_ATTEMPT),
    )

    expect(rounds.beingAsked()?.firstAttempt).toStrictEqual(FIRST_ATTEMPT)
  })

  it('shows no first attempt on the round after the opening one', () => {
    const rounds = PlanningQuestionRounds.fromStageQuestions(
      questionsFile(WITH_A_FOLLOW_UP_QUESTION, FIRST_ATTEMPT),
    )

    expect(rounds.beingAsked()?.ordinal).toBe(2)
    expect(rounds.beingAsked()?.firstAttempt).toBeUndefined()
  })

  it('shows no first attempt on an answered round', () => {
    const rounds = PlanningQuestionRounds.fromStageQuestions(
      questionsFile(SENT_OPENING_ROUND, FIRST_ATTEMPT),
    )

    expect(rounds.answered()).toStrictEqual([
      {
        ordinal: 1,
        answeredAt: '2026-11-30T09:00:00.000Z',
        questions: SENT_OPENING_ROUND,
      },
    ])
  })

  it('asks the questions a stage opened with as round 1', () => {
    const rounds = PlanningQuestionRounds.fromStageQuestions(questionsFile(OPENING_ROUND_QUESTIONS))

    expect(rounds.beingAsked()).toStrictEqual({
      ordinal: 1,
      answeredAt: undefined,
      firstAttempt: undefined,
      questions: OPENING_ROUND_QUESTIONS,
    })
  })

  it('has no answered round while the opening round is being asked', () => {
    const rounds = PlanningQuestionRounds.fromStageQuestions(questionsFile(OPENING_ROUND_QUESTIONS))

    expect(rounds.answered()).toStrictEqual([])
  })

  it('asks the questions that follow an answered round as round 2', () => {
    const rounds = PlanningQuestionRounds.fromStageQuestions(
      questionsFile(WITH_A_FOLLOW_UP_QUESTION),
    )

    expect(rounds.beingAsked()).toStrictEqual({
      ordinal: 2,
      answeredAt: undefined,
      firstAttempt: undefined,
      questions: [FOLLOW_UP_QUESTION],
    })
  })

  it('lists the opening round as answered while round 2 is being asked', () => {
    const rounds = PlanningQuestionRounds.fromStageQuestions(
      questionsFile(WITH_A_FOLLOW_UP_QUESTION),
    )

    expect(rounds.answered()).toStrictEqual([
      {
        ordinal: 1,
        answeredAt: '2026-11-30T09:00:00.000Z',
        questions: SENT_OPENING_ROUND,
      },
    ])
  })

  it('needs another round once only the opening round is answered', () => {
    const rounds = PlanningQuestionRounds.fromStageQuestions(questionsFile(SENT_OPENING_ROUND))

    expect(rounds.needsAnotherRound()).toBe(true)
  })

  it('asks no round once every published round is answered', () => {
    const rounds = PlanningQuestionRounds.fromStageQuestions(questionsFile(SENT_OPENING_ROUND))

    expect(rounds.beingAsked()).toBeUndefined()
  })

  it('needs no other round once the follow-up round is answered', () => {
    const rounds = PlanningQuestionRounds.fromStageQuestions(
      questionsFile(WITH_AN_ANSWERED_FOLLOW_UP),
    )

    expect(rounds.needsAnotherRound()).toBe(false)
    expect(rounds.beingAsked()).toBeUndefined()
  })

  it('lists the answered rounds in the order they were asked', () => {
    const rounds = PlanningQuestionRounds.fromStageQuestions(
      questionsFile(WITH_AN_ANSWERED_FOLLOW_UP),
    )

    expect(rounds.answered().map((round) => round.ordinal)).toStrictEqual([1, 2])
  })

  it('keeps asking a round while a question in it is unanswered', () => {
    const rounds = PlanningQuestionRounds.fromStageQuestions(
      questionsFile(ROUND_WITH_A_TIME_BUT_NO_ANSWER),
    )

    expect(rounds.beingAsked()?.ordinal).toBe(1)
  })

  it('does not list a round as answered while a question in it is unanswered', () => {
    const rounds = PlanningQuestionRounds.fromStageQuestions(
      questionsFile(ROUND_WITH_A_TIME_BUT_NO_ANSWER),
    )

    expect(rounds.answered()).toStrictEqual([])
  })

  it('has no answered round for a stage that asked nothing', () => {
    const rounds = PlanningQuestionRounds.fromStageQuestions(questionsFile([]))

    expect(rounds.answered()).toStrictEqual([])
  })

  it('asks no round for a stage that asked nothing', () => {
    const rounds = PlanningQuestionRounds.fromStageQuestions(questionsFile([]))

    expect(rounds.beingAsked()).toBeUndefined()
  })

  it('needs no other round for a stage that asked nothing', () => {
    const rounds = PlanningQuestionRounds.fromStageQuestions(questionsFile([]))

    expect(rounds.needsAnotherRound()).toBe(false)
  })

  it('keeps answers sent at different times in one round', () => {
    const rounds = PlanningQuestionRounds.fromStageQuestions(
      questionsFile([
        {
          id: 'q-who',
          round: 1,
          question: 'Who has the problem?',
          answer: 'A maintainer.',
          answeredAt: '2026-11-30T09:00:00.000Z',
        },
        {
          id: 'q-what',
          round: 1,
          question: 'What is the problem?',
          answer: 'Nobody can see the flow.',
          answeredAt: '2026-11-30T10:00:00.000Z',
        },
      ]),
    )

    expect(rounds.answered().map((round) => round.ordinal)).toStrictEqual([1])
    expect(rounds.answered()[0]?.questions.map((question) => question.id)).toStrictEqual([
      'q-who',
      'q-what',
    ])
  })

  it('needs another round while the follow-up round is being asked', () => {
    const rounds = PlanningQuestionRounds.fromStageQuestions(
      questionsFile([
        ...SENT_OPENING_ROUND,
        { id: 'q-when', round: 2, question: 'When does it happen?' },
      ]),
    )

    expect(rounds.needsAnotherRound()).toBe(true)
  })

  it('needs no other round while the opening round is being asked', () => {
    const rounds = PlanningQuestionRounds.fromStageQuestions(questionsFile(OPENING_ROUND_QUESTIONS))

    expect(rounds.needsAnotherRound()).toBe(false)
  })

  it('lists only the questions the person has answered', () => {
    const rounds = PlanningQuestionRounds.fromStageQuestions(
      questionsFile(WITH_A_FOLLOW_UP_QUESTION),
    )

    expect(rounds.answeredQuestions().map((question) => question.id)).toStrictEqual([
      'q-who',
      'q-what',
    ])
  })
})
