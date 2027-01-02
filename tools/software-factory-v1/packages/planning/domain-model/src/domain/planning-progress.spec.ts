import type {
  DocumentStatus,
  PlanningDocumentSnapshot,
  PlanningDocumentType,
  PlanningStage,
  PlanningStageQuestions,
  PlanningStageRailRow,
} from '@software-factory/planning-published-language'
import { PLANNING_STAGES } from '@software-factory/planning-published-language'
import { describe, expect, it } from 'vitest'
import { PlanningProgress } from '../index'

const NO_DOCUMENTS: readonly PlanningDocumentSnapshot[] = []
const NO_QUESTIONS: readonly PlanningStageQuestions[] = []

function document(docType: PlanningDocumentType, status: DocumentStatus): PlanningDocumentSnapshot {
  return {
    epicSlug: 'epic-a',
    docType,
    title: docType,
    markdown: `# ${docType}`,
    revision: 'a'.repeat(64),
    status,
    updatedAt: '2026-11-30T10:00:00.000Z',
  }
}

function questionnaire(unansweredQuestionCount: number): PlanningStageQuestions {
  return {
    epicSlug: 'epic-a',
    stage: 'problem-definition',
    updatedAt: '2026-11-30T10:00:00.000Z',
    questions: Array.from({ length: unansweredQuestionCount }, (_unused, index) => ({
      id: `q-${String(index)}`,
      round: 1,
      question: `Question ${String(index)}?`,
    })),
  }
}

function progressOf(stage: PlanningStage): PlanningProgress {
  return PlanningProgress.fromSnapshots({ stage, documents: NO_DOCUMENTS, questions: NO_QUESTIONS })
}

function railRow(stage: PlanningStage, documents: readonly PlanningDocumentSnapshot[]) {
  const rail = PlanningProgress.fromSnapshots({
    stage,
    documents,
    questions: NO_QUESTIONS,
  }).rail()
  const row = rail.find((candidate) => candidate.stage === stage)
  if (row === undefined) {
    throw new RangeError(`Missing rail row for ${stage}`)
  }
  return row
}

function stagesInState(
  currentStage: PlanningStage,
  state: PlanningStageRailRow['state'],
): readonly PlanningStage[] {
  return progressOf(currentStage)
    .rail()
    .filter((row) => row.state === state)
    .map((row) => row.stage)
}

describe('PlanningProgress', () => {
  it('returns one rail row per planning stage in workflow order', () => {
    expect(
      progressOf('problem-definition')
        .rail()
        .map((row) => row.stage),
    ).toStrictEqual([...PLANNING_STAGES])
  })

  it('numbers the rail rows from 1 to 8', () => {
    expect(
      progressOf('problem-definition')
        .rail()
        .map((row) => row.ordinal),
    ).toStrictEqual([1, 2, 3, 4, 5, 6, 7, 8])
  })

  it('names the document of the first six stages on their rail rows', () => {
    expect(
      progressOf('problem-definition')
        .rail()
        .map((row) => row.documentType),
    ).toStrictEqual([
      'problem-definition',
      'solution-exploration',
      'prd',
      'architecture',
      'dogfooding',
      'delivery',
      undefined,
      undefined,
    ])
  })

  it('names no document on more than one rail row', () => {
    const documentTypes = progressOf('problem-definition')
      .rail()
      .map((row) => row.documentType)
      .filter((documentType) => documentType !== undefined)

    expect(new Set(documentTypes).size).toBe(documentTypes.length)
  })

  it('marks the stages before the current one complete', () => {
    expect(stagesInState('prd', 'complete')).toStrictEqual([
      'problem-definition',
      'solution-exploration',
    ])
  })

  it('marks one stage current', () => {
    expect(stagesInState('prd', 'current')).toStrictEqual(['prd'])
  })

  it('locks the stages after the current one', () => {
    expect(stagesInState('prd', 'locked')).toStrictEqual([
      'architecture',
      'dogfooding',
      'delivery-planning',
      'task-creation',
      'planning-complete',
    ])
  })

  it('locks no stage once planning is complete', () => {
    expect(stagesInState('planning-complete', 'locked')).toStrictEqual([])
  })

  it('marks the last stage current once planning is complete', () => {
    expect(stagesInState('planning-complete', 'current')).toStrictEqual(['planning-complete'])
  })

  it('shows no phase on a rail row that is not current', () => {
    const rail = PlanningProgress.fromSnapshots({
      stage: 'prd',
      documents: [document('prd', 'draft')],
      questions: NO_QUESTIONS,
    }).rail()

    expect(rail.filter((row) => row.state !== 'current').map((row) => row.phase)).toStrictEqual(
      Array.from({ length: PLANNING_STAGES.length - 1 }, () => undefined),
    )
  })

  it('waits for your answers while a question is unanswered', () => {
    expect(
      PlanningProgress.fromSnapshots({
        stage: 'problem-definition',
        documents: [document('problem-definition', 'draft')],
        questions: [questionnaire(2)],
      }).phase(),
    ).toStrictEqual({ status: 'preparing', preparation: 'questionnaire', waitingOn: 'you' })
  })

  it('waits for the agent to ask a follow-up round once the opening round is answered', () => {
    expect(
      PlanningProgress.fromSnapshots({
        stage: 'problem-definition',
        documents: NO_DOCUMENTS,
        questions: [
          {
            ...questionnaire(0),
            questions: [
              {
                id: 'q-who',
                round: 1,
                question: 'Who has the problem?',
                answer: 'A maintainer.',
                answeredAt: '2026-11-30T09:00:00.000Z',
              },
            ],
          },
        ],
      }).phase(),
    ).toStrictEqual({ status: 'preparing', preparation: 'questionnaire', waitingOn: 'agent' })
  })

  it('waits for the first draft when the stage asks no questions', () => {
    expect(
      PlanningProgress.fromSnapshots({
        stage: 'problem-definition',
        documents: NO_DOCUMENTS,
        questions: [questionnaire(0)],
      }).phase(),
    ).toStrictEqual({ status: 'preparing', preparation: 'first-draft', waitingOn: 'agent' })
  })

  it('waits for the first draft once the follow-up round is answered', () => {
    expect(
      PlanningProgress.fromSnapshots({
        stage: 'problem-definition',
        documents: NO_DOCUMENTS,
        questions: [
          {
            ...questionnaire(0),
            questions: [
              {
                id: 'q-who',
                round: 1,
                question: 'Who has the problem?',
                answer: 'A maintainer.',
                answeredAt: '2026-11-30T09:00:00.000Z',
              },
              {
                id: 'q-who-signs-off',
                round: 2,
                question: 'You wrote “A maintainer”. Who signs off?',
                answer: 'The maintainer.',
                answeredAt: '2026-11-30T09:10:00.000Z',
              },
            ],
          },
        ],
      }).phase(),
    ).toStrictEqual({ status: 'preparing', preparation: 'first-draft', waitingOn: 'agent' })
  })

  it('waits for the agent to prepare the questionnaire before it has asked anything', () => {
    expect(
      PlanningProgress.fromSnapshots({
        stage: 'architecture',
        documents: NO_DOCUMENTS,
        questions: NO_QUESTIONS,
      }).phase(),
    ).toStrictEqual({ status: 'preparing', preparation: 'questionnaire', waitingOn: 'agent' })
  })

  it('is drafting once the document is written', () => {
    expect(
      PlanningProgress.fromSnapshots({
        stage: 'architecture',
        documents: [document('architecture', 'draft')],
        questions: NO_QUESTIONS,
      }).phase(),
    ).toStrictEqual({ status: 'drafting' })
  })

  it('is drafting once the document of an answered questionnaire is written', () => {
    expect(
      PlanningProgress.fromSnapshots({
        stage: 'problem-definition',
        documents: [document('problem-definition', 'draft')],
        questions: [questionnaire(0)],
      }).phase(),
    ).toStrictEqual({ status: 'drafting' })
  })

  it('is drafting from the start on a stage that writes no document', () => {
    expect(
      PlanningProgress.fromSnapshots({
        stage: 'task-creation',
        documents: NO_DOCUMENTS,
        questions: NO_QUESTIONS,
      }).phase(),
    ).toStrictEqual({ status: 'drafting' })
  })

  it('has no phase on the last stage', () => {
    expect(
      PlanningProgress.fromSnapshots({
        stage: 'planning-complete',
        documents: NO_DOCUMENTS,
        questions: NO_QUESTIONS,
      }).phase(),
    ).toBeUndefined()
  })

  it('shows the phase drafting on the current rail row once its document is written', () => {
    expect(railRow('architecture', [document('architecture', 'draft')]).phase).toStrictEqual({
      status: 'drafting',
    })
  })

  it('shows the phase preparing on the current rail row before its document is written', () => {
    expect(railRow('architecture', NO_DOCUMENTS).phase).toStrictEqual({
      status: 'preparing',
      preparation: 'questionnaire',
      waitingOn: 'agent',
    })
  })

  it.each([
    { stage: 'prd', documentType: 'prd' },
    { stage: 'delivery-planning', documentType: 'delivery' },
    { stage: 'task-creation', documentType: undefined },
    { stage: 'planning-complete', documentType: undefined },
  ] as const)('names $documentType as the document of $stage', ({ stage, documentType }) => {
    expect(progressOf(stage).documentType()).toBe(documentType)
  })

  it.each([
    { documentType: 'prd', stage: 'prd' },
    { documentType: 'architecture', stage: 'architecture' },
    { documentType: 'dogfooding', stage: 'dogfooding' },
    { documentType: 'delivery', stage: 'delivery-planning' },
  ] as const)(
    'names $stage as the only stage that writes $documentType',
    ({ documentType, stage }) => {
      expect(progressOf('prd').stagesProducingDocument(documentType)).toStrictEqual([stage])
    },
  )

  it.each([
    { stage: 'problem-definition', activeDocument: 'problem-definition' },
    { stage: 'prd', activeDocument: 'prd' },
  ] as const)(
    'opens the $activeDocument document at the $stage stage',
    ({ stage, activeDocument }) => {
      expect(progressOf(stage).activeDocumentType()).toBe(activeDocument)
    },
  )

  it.each([
    { why: 'no milestone', markdown: '# Delivery plan' },
    { why: 'a milestone without deliverables', markdown: '### M1: Foundation' },
  ])('refuses to approve a delivery plan with $why', ({ markdown }) => {
    const progress = PlanningProgress.fromSnapshots({
      stage: 'delivery-planning',
      documents: [{ ...document('delivery', 'draft'), markdown }],
      questions: NO_QUESTIONS,
    })

    expect(() => progress.requireDrafting()).toThrow(
      'Cannot approve a delivery plan without deliverables.',
    )
  })

  it('refuses to approve a delivery plan where two deliverables have the same code', () => {
    const progress = PlanningProgress.fromSnapshots({
      stage: 'delivery-planning',
      documents: [
        {
          ...document('delivery', 'draft'),
          markdown: '### M1: One\n#### D1.1: Do it\n#### D1.1: Do more',
        },
      ],
      questions: NO_QUESTIONS,
    })

    expect(() => progress.requireDrafting()).toThrow('D1.1')
  })

  it('lets a delivery plan with a deliverable be approved', () => {
    const progress = PlanningProgress.fromSnapshots({
      stage: 'delivery-planning',
      documents: [{ ...document('delivery', 'draft'), markdown: '### M1: One\n#### D1.1: Do it' }],
      questions: NO_QUESTIONS,
    })

    expect(() => progress.requireDrafting()).not.toThrow()
  })

  it('waits on the agent at task creation until every deliverable has its GitHub issue', () => {
    const deliveryPlan = (markdown: string) => [{ ...document('delivery', 'approved'), markdown }]

    expect(
      railRow('task-creation', deliveryPlan('### M1: One\n#### D1.1: Do it')).phase,
    ).toStrictEqual({ status: 'preparing', preparation: 'github-issues', waitingOn: 'agent' })
    expect(
      railRow('task-creation', deliveryPlan('### M1: One\n#### D1.1: Do it (#7)')).phase,
    ).toStrictEqual({ status: 'drafting' })
  })

  it('keeps the delivery plan open at the stages that write no document of their own', () => {
    expect(progressOf('task-creation').activeDocumentType()).toBe(
      progressOf('delivery-planning').activeDocumentType(),
    )
  })
})
