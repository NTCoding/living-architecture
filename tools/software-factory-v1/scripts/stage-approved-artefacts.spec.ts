import type {
  PlanningDocumentSnapshot,
  PlanningDocumentType,
  PlanningStageRailRow,
} from '@software-factory/planning-published-language'
import { describe, expect, it } from 'vitest'
import { approvedArtefactsBefore } from './stage-approved-artefacts'

function railRow(
  stage: PlanningStageRailRow['stage'],
  ordinal: number,
  documentType: PlanningDocumentType | undefined,
): PlanningStageRailRow {
  return {
    stage,
    ordinal,
    label: stage,
    agentWork: '',
    documentType,
    state: 'complete',
  }
}

const RAIL: readonly PlanningStageRailRow[] = [
  railRow('problem-definition', 1, 'problem-definition'),
  railRow('solution-exploration', 2, 'solution-exploration'),
  railRow('prd', 3, 'prd'),
  railRow('architecture', 4, 'architecture'),
  railRow('dogfooding', 5, 'dogfooding'),
  railRow('delivery-planning', 6, 'delivery'),
  railRow('task-creation', 7, undefined),
  railRow('planning-complete', 8, undefined),
]

function documentOf(
  docType: PlanningDocumentType,
  status: 'draft' | 'approved' | 'missing',
): PlanningDocumentSnapshot {
  return {
    epicSlug: 'epic-a',
    docType,
    title: docType,
    markdown: `# ${docType}\n`,
    revision: 'r1',
    status,
    updatedAt: '2026-11-30T09:00:00.000Z',
  }
}

describe('approvedArtefactsBefore', () => {
  it('holds nothing for the stage the epic opens on', () => {
    expect(
      approvedArtefactsBefore({
        stage: 'problem-definition',
        stageRail: RAIL,
        documents: [documentOf('problem-definition', 'approved')],
      }),
    ).toStrictEqual([])
  })

  it('hands the agent the approved documents of every stage before it, in order', () => {
    expect(
      approvedArtefactsBefore({
        stage: 'prd',
        stageRail: RAIL,
        documents: [
          documentOf('problem-definition', 'approved'),
          documentOf('solution-exploration', 'approved'),
          documentOf('prd', 'missing'),
          documentOf('architecture', 'missing'),
          documentOf('dogfooding', 'missing'),
          documentOf('delivery', 'missing'),
        ],
      }),
    ).toStrictEqual([
      { documentType: 'problem-definition', markdown: '# problem-definition\n' },
      { documentType: 'solution-exploration', markdown: '# solution-exploration\n' },
    ])
  })

  it('leaves out a document the person has not approved', () => {
    expect(
      approvedArtefactsBefore({
        stage: 'prd',
        stageRail: RAIL,
        documents: [
          documentOf('problem-definition', 'approved'),
          documentOf('solution-exploration', 'draft'),
        ],
      }),
    ).toStrictEqual([{ documentType: 'problem-definition', markdown: '# problem-definition\n' }])
  })

  it('holds nothing for a stage the rail does not name', () => {
    expect(
      approvedArtefactsBefore({
        stage: 'prd',
        stageRail: [railRow('problem-definition', 1, 'problem-definition')],
        documents: [documentOf('problem-definition', 'approved')],
      }),
    ).toStrictEqual([])
  })

  it('holds nothing for a stage whose document is missing from the workspace', () => {
    expect(
      approvedArtefactsBefore({
        stage: 'prd',
        stageRail: RAIL,
        documents: [],
      }),
    ).toStrictEqual([])
  })
})
