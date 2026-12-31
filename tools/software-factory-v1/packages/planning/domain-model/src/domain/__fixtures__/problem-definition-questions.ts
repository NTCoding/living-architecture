import type { PlanningStageQuestions } from '@software-factory/planning-published-language'

export const PROBLEM_DEFINITION_QUESTIONS: PlanningStageQuestions = {
  epicSlug: 'software-factory-ux',
  stage: 'problem-definition',
  updatedAt: '2026-11-28T10:00:00.000Z',
  firstAttempt: {
    title: 'Three options I would try, from “It costs a day”',
    lines: ['Show it where the person looks.', 'Say it once, when it changes.'],
  },
  questions: [
    {
      id: 'q-who',
      round: 1,
      question: 'Who has the problem?',
      why: 'It decides the scope.',
      options: [{ label: 'Maintainers', detail: 'People who own two repositories.' }],
    },
    {
      id: 'q-why',
      round: 1,
      question: 'Why does it matter?',
      answer: 'It costs a day.',
      answeredAt: '2026-11-28T09:00:00.000Z',
    },
  ],
}
