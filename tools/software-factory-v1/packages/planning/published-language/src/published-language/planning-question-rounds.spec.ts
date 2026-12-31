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

describe('PlanningQuestionRounds', () => {
  const FIRST_ATTEMPT: AgentFirstAttempt = {
    title: 'Three options I would try, from “Nobody can see the flow”',
    lines: [
      'Show it where the person already looks.',
      'Say it once, when it changes.',
      'Take the state away.',
    ],
  }

  it('carries the first attempt on the round the stage opened on', () => {
    const rounds = PlanningQuestionRounds.fromStageQuestions(
      questionsFile(OPENING_ROUND_QUESTIONS, FIRST_ATTEMPT),
    )

    expect(rounds.beingAsked()?.firstAttempt).toStrictEqual(FIRST_ATTEMPT)
  })

  it('leaves the first attempt off the round the agent asks after the answers', () => {
    const rounds = PlanningQuestionRounds.fromStageQuestions(
      questionsFile(
        [...SENT_OPENING_ROUND, { id: 'q-when', round: 2, question: 'When does it happen?' }],
        FIRST_ATTEMPT,
      ),
    )

    expect(rounds.beingAsked()?.ordinal).toBe(2)
    expect(rounds.beingAsked()?.firstAttempt).toBeUndefined()
  })

  it('leaves the first attempt off the round once its answers are sent', () => {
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
  it('reads the questions a stage opened with as one round, with nothing sent yet', () => {
    const rounds = PlanningQuestionRounds.fromStageQuestions(questionsFile(OPENING_ROUND_QUESTIONS))

    expect(rounds.beingAsked()).toStrictEqual({
      ordinal: 1,
      answeredAt: undefined,
      firstAttempt: undefined,
      questions: OPENING_ROUND_QUESTIONS,
    })
    expect(rounds.answered()).toStrictEqual([])
    expect(rounds.beingAsked()?.ordinal).toBe(1)
  })

  it('keeps answers sent at different times in the round they were asked in', () => {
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

  it('reads the questions asked after the answers as the round after them', () => {
    const rounds = PlanningQuestionRounds.fromStageQuestions(
      questionsFile([
        ...SENT_OPENING_ROUND,
        { id: 'q-when', round: 2, question: 'When does it happen?' },
      ]),
    )

    expect(rounds.answered()).toStrictEqual([
      {
        ordinal: 1,
        answeredAt: '2026-11-30T09:00:00.000Z',
        questions: SENT_OPENING_ROUND,
      },
    ])
    expect(rounds.beingAsked()).toStrictEqual({
      ordinal: 2,
      answeredAt: undefined,
      firstAttempt: undefined,
      questions: [{ id: 'q-when', round: 2, question: 'When does it happen?' }],
    })
  })

  it('owes another round while the last round sent is the one it opened on', () => {
    const rounds = PlanningQuestionRounds.fromStageQuestions(questionsFile(SENT_OPENING_ROUND))

    expect(rounds.needsAnotherRound()).toBe(true)
    expect(rounds.beingAsked()).toBeUndefined()
  })

  it('still owes another round while the follow-up round is being asked', () => {
    const rounds = PlanningQuestionRounds.fromStageQuestions(
      questionsFile([
        ...SENT_OPENING_ROUND,
        { id: 'q-when', round: 2, question: 'When does it happen?' },
      ]),
    )

    expect(rounds.needsAnotherRound()).toBe(true)
  })

  it('owes no further round once a round after the opening one is sent', () => {
    const rounds = PlanningQuestionRounds.fromStageQuestions(
      questionsFile([
        ...SENT_OPENING_ROUND,
        {
          id: 'q-when',
          round: 2,
          question: 'When does it happen?',
          answer: 'Every morning.',
          answeredAt: '2026-11-30T10:00:00.000Z',
        },
      ]),
    )

    expect(rounds.needsAnotherRound()).toBe(false)
    expect(rounds.answered().map((round) => round.ordinal)).toStrictEqual([1, 2])
    expect(rounds.beingAsked()).toBeUndefined()
  })

  it('owes no round at all while the stage is asking its opening round', () => {
    const rounds = PlanningQuestionRounds.fromStageQuestions(questionsFile(OPENING_ROUND_QUESTIONS))

    expect(rounds.needsAnotherRound()).toBe(false)
  })

  it('leaves a round unsent while any question in it is unanswered', () => {
    const rounds = PlanningQuestionRounds.fromStageQuestions(
      questionsFile([
        {
          id: 'q-who',
          round: 1,
          question: 'Who has the problem?',
          answeredAt: '2026-11-30T09:00:00.000Z',
        },
      ]),
    )

    expect(rounds.answered()).toStrictEqual([])
    expect(rounds.beingAsked()?.ordinal).toBe(1)
  })

  it('reports zero rounds or pending questions when the stage asked nothing', () => {
    const rounds = PlanningQuestionRounds.fromStageQuestions(questionsFile([]))

    expect(rounds.answered()).toStrictEqual([])
    expect(rounds.beingAsked()).toBeUndefined()
    expect(rounds.needsAnotherRound()).toBe(false)
  })

  it('lists only the questions the person has answered', () => {
    const rounds = PlanningQuestionRounds.fromStageQuestions(
      questionsFile([
        ...SENT_OPENING_ROUND,
        { id: 'q-next', round: 2, question: 'Who signs off?' },
      ]),
    )

    expect(rounds.answeredQuestions().map((question) => question.id)).toStrictEqual([
      'q-who',
      'q-what',
    ])
  })
})
