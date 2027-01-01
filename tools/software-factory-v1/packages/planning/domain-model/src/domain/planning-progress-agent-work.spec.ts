import type {
  DocumentStatus,
  PlanningQuestion,
  PlanningStage,
} from '@software-factory/planning-published-language'
import { describe, expect, it } from 'vitest'
import { PlanningProgress } from '../index'

const ASKED_AT = '2026-12-31T10:00:00.000Z'
const ANSWERED_OPENING_QUESTION: PlanningQuestion = {
  id: 'q-who',
  round: 1,
  question: 'Who has the problem?',
  answer: 'A maintainer.',
  answeredAt: '2026-12-31T10:05:00.000Z',
}
const FOLLOW_UP_QUESTION: PlanningQuestion = {
  id: 'q-how-often',
  round: 2,
  question: 'How often?',
}
const ANSWERED_FOLLOW_UP_QUESTION: PlanningQuestion = {
  ...FOLLOW_UP_QUESTION,
  answer: 'Every day.',
  answeredAt: '2026-12-31T10:10:00.000Z',
}

function problemDefinitionStage(input: {
  readonly status: DocumentStatus
  readonly questions: readonly PlanningQuestion[]
}): PlanningProgress {
  const stage = { epicSlug: 'role-cache', updatedAt: ASKED_AT }
  return PlanningProgress.fromSnapshots({
    stage: 'problem-definition',
    documents: [
      {
        ...stage,
        docType: 'problem-definition',
        title: 'Role cache',
        markdown: '# Problem Definition',
        revision: 'rev-1',
        status: input.status,
      },
    ],
    questions:
      input.questions.length === 0
        ? []
        : [{ ...stage, stage: 'problem-definition', questions: input.questions }],
  })
}

function stageWithDeliveryPlan(stage: PlanningStage, markdown: string): PlanningProgress {
  return PlanningProgress.fromSnapshots({
    stage,
    documents: [
      {
        epicSlug: 'role-cache',
        docType: 'delivery',
        title: 'Role cache',
        markdown,
        revision: 'rev-1',
        status: 'approved',
        updatedAt: ASKED_AT,
      },
    ],
    questions: [],
  })
}

describe('PlanningProgress.agentMove', () => {
  it.each([
    { move: 'opening round', when: 'the stage has asked no questions', questions: [] },
    {
      move: 'follow-up round',
      when: 'the person has answered the opening round',
      questions: [ANSWERED_OPENING_QUESTION],
    },
    {
      move: 'draft',
      when: 'the person has answered the follow-up round',
      questions: [ANSWERED_OPENING_QUESTION, ANSWERED_FOLLOW_UP_QUESTION],
    },
  ])('returns $move when $when', ({ move, questions }) => {
    expect(problemDefinitionStage({ status: 'missing', questions }).agentMove()).toBe(move)
  })

  it('returns undefined while the person has a question to answer', () => {
    const progress = problemDefinitionStage({
      status: 'missing',
      questions: [ANSWERED_OPENING_QUESTION, FOLLOW_UP_QUESTION],
    })

    expect(progress.agentMove()).toBeUndefined()
  })

  it('returns undefined when the document of the stage is written', () => {
    const progress = problemDefinitionStage({
      status: 'draft',
      questions: [ANSWERED_OPENING_QUESTION, ANSWERED_FOLLOW_UP_QUESTION],
    })

    expect(progress.agentMove()).toBeUndefined()
  })

  it('returns undefined at task creation, because that stage writes no document', () => {
    const progress = stageWithDeliveryPlan('task-creation', '### M1: One\n#### D1.1: Do it')

    expect(progress.agentMove()).toBeUndefined()
  })
})

describe('PlanningProgress.deliverableForNextIssue', () => {
  it('returns the first deliverable without an issue at task creation', () => {
    const progress = stageWithDeliveryPlan(
      'task-creation',
      '### M1: One\n#### D1.1: Do it (#7)\n#### D1.2: Do more\n#### D1.3: Do the rest',
    )

    expect(progress.deliverableForNextIssue()?.code).toBe('D1.2')
  })

  it('returns undefined when every deliverable has an issue', () => {
    const progress = stageWithDeliveryPlan('task-creation', '### M1: One\n#### D1.1: Do it (#7)')

    expect(progress.deliverableForNextIssue()).toBeUndefined()
  })

  it('returns undefined at a stage before task creation', () => {
    const progress = stageWithDeliveryPlan('delivery-planning', '### M1: One\n#### D1.1: Do it')

    expect(progress.deliverableForNextIssue()).toBeUndefined()
  })
})
