import type {
  PlanningStageQuestions,
  PlanningStageRailRow,
} from '@software-factory/planning-published-language'
import { describe, expect, it } from 'vitest'
import { PROBLEM_DEFINITION_QUESTIONS } from './__fixtures__/questionnaire-rounds'
import { questionnaireNote, resolveQuestionnaireView } from './questionnaire-view'

describe('questionnaireNote', () => {
  it('returns nothing for the first questions of a stage', () => {
    expect(questionnaireNote({ questionCount: 2, needsAnotherRound: false })).toBeUndefined()
  })

  it.each([
    { questionCount: 1, note: 'Your answers led to 1 more question.' },
    { questionCount: 12, note: 'Your answers led to 12 more questions.' },
  ])('explains why the agent asks $questionCount more', ({ questionCount, note }) => {
    expect(questionnaireNote({ questionCount, needsAnotherRound: true })).toBe(note)
  })
})

describe('resolveQuestionnaireView', () => {
  const ROW: PlanningStageRailRow = {
    stage: 'problem-definition',
    ordinal: 1,
    label: 'Problem definition',
    agentWork: '',
    documentType: 'problem-definition',
    state: 'current',
    phase: { status: 'preparing', preparation: 'questionnaire', waitingOn: 'you' },
  }

  const ASKED_AGAIN: PlanningStageQuestions = {
    ...PROBLEM_DEFINITION_QUESTIONS,
    questions: [
      {
        id: 'q-who',
        round: 1,
        question: 'Who has the problem?',
        answer: 'A maintainer.',
        answeredAt: '2026-11-30T09:00:00.000Z',
      },
      {
        id: 'q-why',
        round: 1,
        question: 'Why does it matter?',
        answer: 'It costs a day.',
        answeredAt: '2026-11-30T09:00:00.000Z',
      },
      { id: 'q-when', round: 2, question: 'When does it happen?' },
    ],
  }

  const OPENING_ROUND_ANSWERED_AT_TWO_TIMES: PlanningStageQuestions = {
    ...PROBLEM_DEFINITION_QUESTIONS,
    questions: [
      {
        id: 'q-who',
        round: 1,
        question: 'Who has the problem?',
        answer: 'A maintainer.',
        answeredAt: '2026-11-30T09:00:00.000Z',
      },
      {
        id: 'q-why',
        round: 1,
        question: 'Why does it matter?',
        answer: 'It costs a day.',
        answeredAt: '2026-11-30T10:00:00.000Z',
      },
    ],
  }

  it('returns the follow-up round while its question is unanswered', () => {
    expect(
      resolveQuestionnaireView({
        questions: [ASKED_AGAIN],
        selectedRailRow: ROW,
      }),
    ).toStrictEqual({
      stage: 'problem-definition',
      stageLabel: 'Problem definition',
      currentRound: {
        ordinal: 2,
        answeredAt: undefined,
        questions: [{ id: 'q-when', round: 2, question: 'When does it happen?' }],
      },
      needsAnotherRound: true,
    })
  })

  it('leaves the answers already sent out of the view', () => {
    const view = resolveQuestionnaireView({
      questions: [ASKED_AGAIN],
      selectedRailRow: ROW,
    })

    expect(view?.currentRound?.questions.map((question) => question.id)).toStrictEqual(['q-when'])
    expect(Object.keys(view ?? {})).toStrictEqual([
      'stage',
      'stageLabel',
      'currentRound',
      'needsAnotherRound',
    ])
  })

  it('asks nothing once every opening question is answered, whenever each answer arrived', () => {
    const view = resolveQuestionnaireView({
      questions: [OPENING_ROUND_ANSWERED_AT_TWO_TIMES],
      selectedRailRow: ROW,
    })

    expect(view).toBeUndefined()
  })

  it('reads the four questions a stage opened on as its first round when one is already answered', () => {
    expect(
      resolveQuestionnaireView({
        questions: [
          {
            ...PROBLEM_DEFINITION_QUESTIONS,
            questions: [
              {
                id: 'q-who',
                round: 1,
                question: 'Who has the problem?',
                answer: 'A maintainer.',
                answeredAt: '2026-11-30T09:00:00.000Z',
              },
              { id: 'q-what', round: 1, question: 'What is the problem?' },
              { id: 'q-where', round: 1, question: 'Where does it happen?' },
              { id: 'q-why', round: 1, question: 'Why does it matter?' },
            ],
          },
        ],
        selectedRailRow: ROW,
      })?.currentRound?.ordinal,
    ).toBe(1)
  })

  it('returns the opening round while its questions are unanswered', () => {
    expect(
      resolveQuestionnaireView({
        questions: [PROBLEM_DEFINITION_QUESTIONS],
        selectedRailRow: ROW,
      }),
    ).toStrictEqual({
      stage: 'problem-definition',
      stageLabel: 'Problem definition',
      currentRound: {
        ordinal: 1,
        answeredAt: undefined,
        questions: PROBLEM_DEFINITION_QUESTIONS.questions,
      },
      needsAnotherRound: false,
    })
  })

  it('hides the questionnaire once the agent is preparing the round after your answers', () => {
    expect(
      resolveQuestionnaireView({
        questions: [ASKED_AGAIN],
        selectedRailRow: {
          ...ROW,
          phase: { status: 'preparing', preparation: 'questionnaire', waitingOn: 'agent' },
        },
      }),
    ).toBeUndefined()
  })

  it('hides the questionnaire once the stage is drafting', () => {
    expect(
      resolveQuestionnaireView({
        questions: [ASKED_AGAIN],
        selectedRailRow: { ...ROW, phase: { status: 'drafting' } },
      }),
    ).toBeUndefined()
  })

  it('hides the questionnaire when no stage row is selected', () => {
    expect(
      resolveQuestionnaireView({
        questions: [PROBLEM_DEFINITION_QUESTIONS],
        selectedRailRow: undefined,
      }),
    ).toBeUndefined()
  })

  it('hides the questionnaire when the reader is on another stage', () => {
    expect(
      resolveQuestionnaireView({
        questions: [PROBLEM_DEFINITION_QUESTIONS],
        selectedRailRow: { ...ROW, stage: 'prd' },
      }),
    ).toBeUndefined()
  })

  it('hides the questionnaire when the stage has none', () => {
    expect(
      resolveQuestionnaireView({
        questions: [],
        selectedRailRow: ROW,
      }),
    ).toBeUndefined()
  })
})
