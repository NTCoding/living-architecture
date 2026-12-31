import type { PlanningStageQuestions } from '@software-factory/planning-published-language'
import type { QuestionnaireView } from '../questionnaire-view'

export const PROBLEM_DEFINITION_QUESTIONS: PlanningStageQuestions = {
  epicSlug: 'epic-a',
  stage: 'problem-definition',
  updatedAt: '2026-11-30T10:00:00.000Z',
  questions: [
    { id: 'q-who', round: 1, question: 'Who has the problem?', why: 'It sets the scope.' },
    { id: 'q-why', round: 1, question: 'Why does it matter?' },
  ],
}

export const CURRENT_ROUND: QuestionnaireView = {
  stage: 'problem-definition',
  stageLabel: 'Problem definition',
  currentRound: {
    ordinal: 1,
    questions: PROBLEM_DEFINITION_QUESTIONS.questions,
    answeredAt: undefined,
    firstAttempt: undefined,
  },
  needsAnotherRound: false,
}

export const HALF_ANSWERED_ROUND: QuestionnaireView = {
  stage: 'problem-definition',
  stageLabel: 'Problem definition',
  currentRound: {
    ordinal: 1,
    answeredAt: undefined,
    firstAttempt: undefined,
    questions: [
      {
        id: 'q-who',
        round: 1,
        question: 'Who has the problem?',
        answer: 'A maintainer.',
        answeredAt: '2026-11-30T09:00:00.000Z',
      },
      { id: 'q-why', round: 1, question: 'Why does it matter?' },
    ],
  },
  needsAnotherRound: false,
}

export const FOLLOW_UP_ROUND: QuestionnaireView = {
  stage: 'problem-definition',
  stageLabel: 'Problem definition',
  currentRound: {
    ordinal: 2,
    answeredAt: undefined,
    firstAttempt: undefined,
    questions: [
      {
        id: 'q-who-signs-off',
        round: 2,
        question: 'You wrote “A maintainer”. Who signs off?',
      },
      {
        id: 'q-what-worst',
        round: 2,
        question: 'You said “Nobody can see it”. What is the worst case?',
      },
    ],
  },
  needsAnotherRound: true,
}

export const FIRST_ATTEMPT_TITLE = 'Three options I would try, from “Nobody can see the flow”'
export const FIRST_ATTEMPT_LINES = [
  'Show it where the person already looks.',
  'Say it once, when it changes.',
  'Take the state away.',
]

export const WRAPPING_QUESTIONS = [
  'What has to be true inside an epic before you’d say it is waiting on you, and not on the agents?',
  'Which boards, queues, or tools have you used that already show you what is waiting on you well — and what should I look at, or deliberately leave out?',
  'When you open this in the morning, what do you want to see first, and what would make you stop trusting it and go back to reading every epic?',
  'What should this never do — what would make you switch it off for good?',
]

export const OPENING_ROUND_WITH_WRAPPING_QUESTIONS: QuestionnaireView = {
  stage: 'solution-exploration',
  stageLabel: 'Solution exploration',
  currentRound: {
    ordinal: 1,
    answeredAt: undefined,
    firstAttempt: undefined,
    questions: WRAPPING_QUESTIONS.map((question, position) => ({
      id: `q-wrap-${String(position)}`,
      round: 1,
      question,
    })),
  },
  needsAnotherRound: false,
}

export const ROUND_CARRYING_A_FIRST_ATTEMPT: QuestionnaireView = {
  stage: 'solution-exploration',
  stageLabel: 'Solution exploration',
  currentRound: {
    ordinal: 1,
    answeredAt: undefined,
    firstAttempt: { title: FIRST_ATTEMPT_TITLE, lines: FIRST_ATTEMPT_LINES },
    questions: [
      { id: 'q-options', round: 1, question: 'Which of these three is closest?' },
      { id: 'q-constraints', round: 1, question: 'What must any of them work within?' },
    ],
  },
  needsAnotherRound: false,
}
