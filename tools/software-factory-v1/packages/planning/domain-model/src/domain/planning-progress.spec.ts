import type {
  DocumentStatus,
  PlanningDocumentSnapshot,
  PlanningDocumentType,
  PlanningStage,
  PlanningStageQuestions,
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

describe('PlanningProgress', () => {
  it('returns one rail row per planning stage in workflow order', () => {
    const rail = PlanningProgress.fromSnapshots({
      stage: 'problem-definition',
      documents: NO_DOCUMENTS,
      questions: NO_QUESTIONS,
    }).rail()

    expect(rail.map((row) => row.stage)).toStrictEqual([...PLANNING_STAGES])
    expect(rail.map((row) => row.ordinal)).toStrictEqual([1, 2, 3, 4, 5, 6, 7, 8])
  })

  it('assigns each stage a distinct documentType with zero duplicates', () => {
    const documentTypes = PlanningProgress.fromSnapshots({
      stage: 'problem-definition',
      documents: NO_DOCUMENTS,
      questions: NO_QUESTIONS,
    })
      .rail()
      .map((row) => row.documentType)
      .filter((documentType) => documentType !== undefined)

    expect(documentTypes).toStrictEqual([
      'problem-definition',
      'solution-exploration',
      'prd',
      'architecture',
      'dogfooding',
      'delivery',
    ])
    expect(new Set(documentTypes).size).toBe(documentTypes.length)
  })

  it('marks earlier stages complete while later stages remain locked', () => {
    const rail = PlanningProgress.fromSnapshots({
      stage: 'prd',
      documents: NO_DOCUMENTS,
      questions: NO_QUESTIONS,
    }).rail()

    expect(rail.filter((row) => row.state === 'complete').map((row) => row.stage)).toStrictEqual([
      'problem-definition',
      'solution-exploration',
    ])
    expect(rail.filter((row) => row.state === 'current').map((row) => row.stage)).toStrictEqual([
      'prd',
    ])
    expect(rail.at(-1)?.state).toBe('locked')
  })

  it('marks planning-complete as current leaving zero stages locked', () => {
    const rail = PlanningProgress.fromSnapshots({
      stage: 'planning-complete',
      documents: NO_DOCUMENTS,
      questions: NO_QUESTIONS,
    }).rail()

    expect(rail.filter((row) => row.state === 'locked')).toHaveLength(0)
    expect(rail.at(-1)?.state).toBe('current')
  })

  it('leaves the phase off every stage that is not current', () => {
    const rail = PlanningProgress.fromSnapshots({
      stage: 'prd',
      documents: [document('prd', 'draft')],
      questions: NO_QUESTIONS,
    }).rail()

    expect(rail.filter((row) => row.state !== 'current').map((row) => row.phase)).toStrictEqual(
      Array.from({ length: PLANNING_STAGES.length - 1 }, () => undefined),
    )
  })

  it('prepares with your questionnaire while a question is unanswered', () => {
    expect(
      PlanningProgress.fromSnapshots({
        stage: 'problem-definition',
        documents: [document('problem-definition', 'draft')],
        questions: [questionnaire(2)],
      }).phase(),
    ).toStrictEqual({ status: 'preparing', preparation: 'questionnaire', waitingOn: 'you' })
  })

  it('asks the follow-up round once the opening round is sent', () => {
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

  it('writes the first draft when the stage asks no questions at all', () => {
    expect(
      PlanningProgress.fromSnapshots({
        stage: 'problem-definition',
        documents: NO_DOCUMENTS,
        questions: [questionnaire(0)],
      }).phase(),
    ).toStrictEqual({ status: 'preparing', preparation: 'first-draft', waitingOn: 'agent' })
  })

  it('writes the draft once the follow-up round is sent, because nothing is left to ask', () => {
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

  it('opens a stage on its questionnaire before the agent has asked anything', () => {
    expect(
      PlanningProgress.fromSnapshots({
        stage: 'architecture',
        documents: NO_DOCUMENTS,
        questions: NO_QUESTIONS,
      }).phase(),
    ).toStrictEqual({ status: 'preparing', preparation: 'questionnaire', waitingOn: 'agent' })
  })

  it('drafts once the document is written', () => {
    expect(
      PlanningProgress.fromSnapshots({
        stage: 'architecture',
        documents: [document('architecture', 'draft')],
        questions: NO_QUESTIONS,
      }).phase(),
    ).toStrictEqual({ status: 'drafting' })
  })

  it('drafts once the questionnaire is behind the written document', () => {
    expect(
      PlanningProgress.fromSnapshots({
        stage: 'problem-definition',
        documents: [document('problem-definition', 'draft')],
        questions: [questionnaire(0)],
      }).phase(),
    ).toStrictEqual({ status: 'drafting' })
  })

  it('opens a stage that writes no document straight into drafting', () => {
    expect(
      PlanningProgress.fromSnapshots({
        stage: 'task-creation',
        documents: NO_DOCUMENTS,
        questions: NO_QUESTIONS,
      }).phase(),
    ).toStrictEqual({ status: 'drafting' })
  })

  it('gives the last stage no phase at all, because nothing follows it', () => {
    expect(
      PlanningProgress.fromSnapshots({
        stage: 'planning-complete',
        documents: NO_DOCUMENTS,
        questions: NO_QUESTIONS,
      }).phase(),
    ).toBeUndefined()
  })

  it('carries the phase of the current stage on its rail row', () => {
    expect(railRow('architecture', [document('architecture', 'draft')]).phase).toStrictEqual({
      status: 'drafting',
    })
    expect(railRow('architecture', NO_DOCUMENTS).phase).toStrictEqual({
      status: 'preparing',
      preparation: 'questionnaire',
      waitingOn: 'agent',
    })
  })

  it('names the document a stage writes', () => {
    expect(progressOf('prd').documentType()).toBe('prd')
    expect(progressOf('delivery-planning').documentType()).toBe('delivery')
    expect(progressOf('task-creation').documentType()).toBeUndefined()
    expect(progressOf('planning-complete').documentType()).toBeUndefined()
  })

  it('names the one stage whose document a document is', () => {
    const progress = progressOf('prd')
    expect(progress.stagesProducingDocument('prd')).toStrictEqual(['prd'])
    expect(progress.stagesProducingDocument('architecture')).toStrictEqual(['architecture'])
    expect(progress.stagesProducingDocument('dogfooding')).toStrictEqual(['dogfooding'])
    expect(progress.stagesProducingDocument('delivery')).toStrictEqual(['delivery-planning'])
  })

  it.each([
    { stage: 'problem-definition', activeDocument: 'problem-definition' },
    { stage: 'prd', activeDocument: 'prd' },
  ] as const)(
    'opens the $activeDocument document at the $stage stage',
    ({ stage, activeDocument }) => {
      expect(progressOf(stage).activeDocumentType()).toBe(activeDocument)
    },
  )

  it('keeps the delivery plan open at the stages that write no document of their own', () => {
    expect(progressOf('task-creation').activeDocumentType()).toBe(
      progressOf('delivery-planning').activeDocumentType(),
    )
  })
})
